import Decimal from "decimal.js";
import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "./fakeDb.js";

const fake = vi.hoisted(() => ({ current: null as any }));
vi.mock("@prisma/client", async () => {
  const { default: D } = await import("decimal.js");
  return { Prisma: { Decimal: D } };
});
vi.mock("../src/db.js", () => ({
  prisma: new Proxy({}, { get: (_t, k) => fake.current.db[k as string] }),
}));
vi.mock("../src/notifications.js", () => ({ notify: vi.fn(), notifyAdmins: vi.fn() }));
vi.mock("../src/pi.js", async (orig) => ({
  ...(await orig<typeof import("../src/pi.js")>()),
  getPayment: vi.fn(),
  approvePayment: vi.fn(async () => ({})),
  completePayment: vi.fn(async () => ({})),
  cancelPayment: vi.fn(async () => ({})),
}));

import { signSession } from "../src/auth.js";
import * as pi from "../src/pi.js";
import { paymentsRouter } from "../src/payments.js";

const app = express();
app.use(express.json());
app.use("/api", paymentsRouter);

const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const auth = (uid = "u1") => ({ Authorization: `Bearer ${signSession(uid)}` });
const getPayment = vi.mocked(pi.getPayment);

let state: ReturnType<typeof createFakeDb>;

function piObject(over: Record<string, unknown> = {}, status: Record<string, boolean> = {}) {
  return {
    identifier: "pi-pay-1",
    user_uid: "pi-u1",
    amount: 0.6,
    memo: "",
    metadata: {},
    status: {
      developer_approved: false,
      transaction_verified: false,
      developer_completed: false,
      cancelled: false,
      user_cancelled: false,
      ...status,
    },
    transaction: null,
    ...over,
  } as unknown as pi.PiPayment;
}

const DELIVERY = { mode: "DELIVERY", fullName: "Alice Test", phone: "0100000000", city: "Cotonou", address: "Quartier Haie Vive, rue 12" };

async function prepareOrder(userId = "u1", delivery: object | null = DELIVERY) {
  return request(app)
    .post("/api/payments/prepare")
    .set(auth(userId))
    .send({ kind: "ORDER", amount: 9999, delivery, items: [{ productId: P1, quantity: 2 }, { productId: P2, quantity: 1 }] });
}

beforeEach(() => {
  vi.clearAllMocks();
  state = createFakeDb();
  fake.current = state;
  const base = { published: true, archived: false, forShop: true, name: "x" };
  state.t.products.push(
    { id: P1, ...base, pricePi: new Decimal("0.25") },
    { id: P2, ...base, pricePi: new Decimal("0.1") },
  );
});

describe("prepare", () => {
  it("calcule le montant sur le serveur et ignore celui du navigateur", async () => {
    const r = await prepareOrder();
    expect(r.status).toBe(200);
    expect(r.body.amount).toBeCloseTo(0.6);
    expect(r.body.metadata.paymentId).toBe(r.body.paymentId);
  });

  it("exige une connexion", async () => {
    const r = await request(app).post("/api/payments/prepare").send({ kind: "ORDER", items: [] });
    expect(r.status).toBe(401);
  });

  it("réutilise une préparation identique non démarrée", async () => {
    const a = await prepareOrder();
    const b = await prepareOrder();
    expect(b.body.paymentId).toBe(a.body.paymentId);
    expect(state.t.orders).toHaveLength(1);
  });

  it("refuse un montant au-dessus du plafond de test", async () => {
    state.t.products[0].pricePi = new Decimal("20");
    const r = await prepareOrder();
    expect(r.status).toBe(409);
    expect(r.body.error).toBe("Montant maximal autorisé pendant la phase de test : 10 Pi.");
    expect(state.t.payments).toHaveLength(0);
  });

  it("exige une adresse de livraison", async () => {
    expect((await prepareOrder("u1", null)).status).toBe(400);
    expect((await prepareOrder("u1", { mode: "DELIVERY", fullName: "Alice", phone: "0100000000" })).status).toBe(400);
    expect(state.t.orders).toHaveLength(0);
  });

  it("enregistre l'adresse sur la commande, ou seulement le contact pour un retrait", async () => {
    await prepareOrder();
    expect(state.t.orders[0].deliveryCity).toBe("Cotonou");
    const r = await prepareOrder("u1", { mode: "PICKUP", fullName: "Alice", phone: "0100000000" });
    expect(r.status).toBe(200);
  });

  it("refuse un produit archivé", async () => {
    state.t.products[1].archived = true;
    expect((await prepareOrder()).status).toBe(400);
  });
});

describe("approve", () => {
  async function prepared() {
    const r = await prepareOrder();
    return r.body as { paymentId: string };
  }

  it("approuve un paiement valide", async () => {
    const { paymentId } = await prepared();
    getPayment.mockResolvedValue(piObject({ metadata: { paymentId } }));
    const r = await request(app).post("/api/payments/approve").set(auth()).send({ piPaymentId: "pi-pay-1" });
    expect(r.status).toBe(200);
    expect(pi.approvePayment).toHaveBeenCalledTimes(1);
    expect(state.t.payments[0].status).toBe("APPROVED");
  });

  it("refuse si le paiement Pi appartient à un autre utilisateur", async () => {
    const { paymentId } = await prepared();
    getPayment.mockResolvedValue(piObject({ metadata: { paymentId }, user_uid: "pi-u2" }));
    const r = await request(app).post("/api/payments/approve").set(auth()).send({ piPaymentId: "pi-pay-1" });
    expect(r.status).toBe(403);
    expect(pi.approvePayment).not.toHaveBeenCalled();
  });

  it("refuse si un autre utilisateur de l'application tente d'approuver", async () => {
    const { paymentId } = await prepared();
    getPayment.mockResolvedValue(piObject({ metadata: { paymentId }, user_uid: "pi-u2" }));
    const r = await request(app).post("/api/payments/approve").set(auth("u2")).send({ piPaymentId: "pi-pay-1" });
    expect(r.status).toBe(404);
    expect(pi.approvePayment).not.toHaveBeenCalled();
  });

  it("refuse si le montant diffère", async () => {
    const { paymentId } = await prepared();
    getPayment.mockResolvedValue(piObject({ metadata: { paymentId }, amount: 0.1 }));
    const r = await request(app).post("/api/payments/approve").set(auth()).send({ piPaymentId: "pi-pay-1" });
    expect(r.status).toBe(409);
    expect(pi.approvePayment).not.toHaveBeenCalled();
  });
});

describe("complete", () => {
  async function approved() {
    const { body } = await prepareOrder();
    getPayment.mockResolvedValue(piObject({ metadata: { paymentId: body.paymentId } }));
    await request(app).post("/api/payments/approve").set(auth()).send({ piPaymentId: "pi-pay-1" });
    return body.paymentId as string;
  }
  const done = (paymentId: string) =>
    piObject(
      { metadata: { paymentId }, transaction: { txid: "tx1", verified: true } },
      { developer_approved: true, transaction_verified: true },
    );

  it("marque la commande payée, et reste idempotent", async () => {
    const paymentId = await approved();
    getPayment.mockResolvedValue(done(paymentId));
    const body = { piPaymentId: "pi-pay-1", txid: "tx1" };
    const a = await request(app).post("/api/payments/complete").set(auth()).send(body);
    const b = await request(app).post("/api/payments/complete").set(auth()).send(body);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(b.body.already).toBe(true);
    expect(pi.completePayment).toHaveBeenCalledTimes(1);
    expect(state.t.orders[0].status).toBe("PAID");
    expect(state.t.payments[0].status).toBe("COMPLETED");
  });

  it("refuse si la transaction n'est pas vérifiée", async () => {
    const paymentId = await approved();
    getPayment.mockResolvedValue(piObject({ metadata: { paymentId } }, { developer_approved: true }));
    const r = await request(app).post("/api/payments/complete").set(auth()).send({ piPaymentId: "pi-pay-1", txid: "tx1" });
    expect(r.status).toBe(409);
    expect(state.t.orders[0].status).toBe("PENDING_PAYMENT");
  });

  it("refuse un txid différent de celui de Pi", async () => {
    const paymentId = await approved();
    getPayment.mockResolvedValue(done(paymentId));
    const r = await request(app).post("/api/payments/complete").set(auth()).send({ piPaymentId: "pi-pay-1", txid: "autre" });
    expect(r.status).toBe(409);
    expect(pi.completePayment).not.toHaveBeenCalled();
  });
});

describe("incomplete", () => {
  it("annule localement un paiement annulé chez Pi", async () => {
    const { body } = await prepareOrder();
    getPayment.mockResolvedValue(piObject({ metadata: { paymentId: body.paymentId } }, { user_cancelled: true }));
    const r = await request(app).post("/api/payments/incomplete").set(auth()).send({ piPaymentId: "pi-pay-1" });
    expect(r.body.state).toBe("cancelled");
    expect(state.t.payments[0].status).toBe("CANCELLED");
  });
});

describe("paiement d'un devis", () => {
  const quote = (over: Record<string, unknown> = {}) => ({
    id: "33333333-3333-4333-8333-333333333333",
    userId: "u1",
    status: "QUOTE_SENT",
    feePi: new Decimal("0.1"),
    quoteAmountPi: new Decimal("3"),
    quoteValidUntil: new Date(Date.now() + 86_400_000),
    ...over,
  });
  const body = { kind: "QUOTE_SERVICE", quoteId: "33333333-3333-4333-8333-333333333333", delivery: DELIVERY };

  it("enregistre l'adresse puis prépare le paiement du montant du devis", async () => {
    state.t.quotes.push(quote());
    const r = await request(app).post("/api/payments/prepare").set(auth()).send(body);
    expect(r.status).toBe(200);
    expect(r.body.amount).toBe(3);
    expect(state.t.quotes[0].deliveryCity).toBe("Cotonou");
  });

  it("refuse un devis expiré", async () => {
    state.t.quotes.push(quote({ quoteValidUntil: new Date(Date.now() - 1000) }));
    const r = await request(app).post("/api/payments/prepare").set(auth()).send(body);
    expect(r.status).toBe(409);
  });

  it("refuse sans adresse", async () => {
    state.t.quotes.push(quote());
    const r = await request(app).post("/api/payments/prepare").set(auth()).send({ ...body, delivery: undefined });
    expect(r.status).toBe(400);
  });

  it("refuse le devis d'un autre client", async () => {
    state.t.quotes.push(quote({ userId: "u2" }));
    const r = await request(app).post("/api/payments/prepare").set(auth()).send(body);
    expect(r.status).toBe(404);
  });
});
