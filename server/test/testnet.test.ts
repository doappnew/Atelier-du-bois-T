import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "./fakeDb.js";

const fake = vi.hoisted(() => ({ current: null as any }));
vi.mock("@prisma/client", async () => {
  const { default: D } = await import("decimal.js");
  return { Prisma: { Decimal: D } };
});
vi.mock("../src/db.js", () => ({ prisma: new Proxy({}, { get: (_t, k) => fake.current.db[k as string] }) }));
vi.mock("express-rate-limit", () => ({ default: () => (_q: unknown, _r: unknown, next: () => void) => next() }));
vi.mock("../src/notifications.js", () => ({
  notify: vi.fn(async (userId: string, title: string) => {
    fake.current.t.notifications.push({ userId, title });
  }),
  notifyAdmins: vi.fn(),
}));
vi.mock("../src/a2u.js", async (orig) => ({
  ...(await orig<typeof import("../src/a2u.js")>()),
  submitA2uPayment: vi.fn(async () => "tx-hash-1"),
}));
vi.mock("../src/pi.js", async (orig) => ({
  ...(await orig<typeof import("../src/pi.js")>()),
  createA2uPayment: vi.fn(),
  completePayment: vi.fn(async () => ({})),
  cancelPayment: vi.fn(async () => ({})),
}));

import { submitA2uPayment } from "../src/a2u.js";
import { signSession } from "../src/auth.js";
import { config } from "../src/config.js";
import * as pi from "../src/pi.js";
import { maybeNotifyTestnet, testnetRouter, TESTNET_NOTIF_TITLE } from "../src/testnet.js";

const app = express();
app.use(express.json());
app.use("/api", testnetRouter);

const auth = (uid: string) => ({ Authorization: `Bearer ${signSession(uid)}` });
const payout = (uid = "u1", body: object = {}) => request(app).post("/api/testnet-payout").set(auth(uid)).send(body);
const status = (uid = "u1") => request(app).get("/api/testnet-status").set(auth(uid));
const createA2u = vi.mocked(pi.createA2uPayment);

let state: ReturnType<typeof createFakeDb>;

beforeEach(() => {
  vi.clearAllMocks();
  state = createFakeDb();
  fake.current = state;
  config.TESTNET_PAYOUT = "1";
  config.PI_WALLET_SEED = "SSECRETSEEDFORTESTSONLY";
  config.TESTNET_PAYOUT_AMOUNT = 0.1;
  createA2u.mockImplementation(async () => ({
    identifier: "pay-" + Math.random().toString(36).slice(2, 10),
    network: "Pi Testnet",
    to_address: "GDEST",
    from_address: undefined,
  }));
});

describe("route fermée", () => {
  it("sans configuration (TESTNET_PAYOUT absent)", async () => {
    config.TESTNET_PAYOUT = "";
    const r = await payout();
    expect(r.status).toBe(404);
    expect(r.body.error).toBe("Indisponible");
    expect(createA2u).not.toHaveBeenCalled();
  });

  it("sans PI_WALLET_SEED", async () => {
    config.PI_WALLET_SEED = "";
    expect((await payout()).status).toBe(404);
    expect(state.t.payouts).toHaveLength(0);
  });

  it("après la clôture par l'administrateur", async () => {
    state.t.settings.push({ key: "testnet_tests_closed", value: "1" });
    expect((await payout()).status).toBe(404);
    expect(createA2u).not.toHaveBeenCalled();
  });
});

describe("envoi de test", () => {
  it("envoie le montant fixé par le serveur, jamais celui du navigateur", async () => {
    const r = await payout("u1", { amount: 999 });
    expect(r.status).toBe(200);
    expect(createA2u.mock.calls[0][0].amount).toBe(0.1);
    expect(createA2u.mock.calls[0][0].uid).toBe("pi-u1");
    expect(state.t.payouts[0].status).toBe("COMPLETED");
    expect(state.t.payouts[0].txid).toBe("tx-hash-1");
  });

  it("ne dépasse jamais 1 Pi même si la configuration est plus haute", async () => {
    config.TESTNET_PAYOUT_AMOUNT = 50;
    await payout();
    expect(createA2u.mock.calls[0][0].amount).toBe(1);
  });

  it("un seul envoi par compte", async () => {
    expect((await payout("u1")).status).toBe(200);
    const second = await payout("u1");
    expect(second.status).toBe(409);
    expect(createA2u).toHaveBeenCalledTimes(1);
  });

  it("plafond de 5 pionniers", async () => {
    for (const u of ["u1", "u2", "u3", "u4", "u5"]) expect((await payout(u)).status).toBe(200);
    const sixth = await payout("u6");
    expect(sixth.status).toBe(403);
    expect(sixth.body.error).toBe("Le nombre maximal de pionniers du test est atteint.");
    expect(createA2u).toHaveBeenCalledTimes(5);
  });

  it("un échec ne consomme pas de place et permet de réessayer", async () => {
    createA2u.mockRejectedValueOnce(new pi.PiApiError(500, "/payments", "server_error", "x"));
    const failed = await payout("u1");
    expect(failed.status).toBe(502);
    expect(state.t.payouts[0].status).toBe("FAILED");
    expect((await payout("u1")).status).toBe(200);
    expect(state.t.payouts[0].status).toBe("COMPLETED");
  });

  it("refuse et annule si le paiement n'est pas sur Pi Testnet", async () => {
    createA2u.mockResolvedValueOnce({ identifier: "pay-main", network: "Pi Network", to_address: "GDEST" });
    const r = await payout("u1");
    expect(r.status).toBe(502);
    expect(submitA2uPayment).not.toHaveBeenCalled();
    expect(pi.cancelPayment).toHaveBeenCalledWith("pay-main");
    expect(state.t.payouts[0].status).toBe("FAILED");
  });

  it("si la transaction est partie mais la finalisation échoue, la place reste bloquée (pas de double envoi)", async () => {
    vi.mocked(pi.completePayment).mockRejectedValue(new pi.PiApiError(500, "/payments/:id", "x", "x"));
    const r = await payout("u1");
    expect(r.status).toBe(202);
    expect(state.t.payouts[0].status).toBe("PENDING");
    expect((await payout("u1")).status).toBe(409);
    expect(submitA2uPayment).toHaveBeenCalledTimes(1);
    vi.mocked(pi.completePayment).mockResolvedValue({} as never);
  });
});

describe("statut et affichage", () => {
  it("disponible, puis masqué après réception (une fois reçu, plus de bouton)", async () => {
    expect((await status()).body).toEqual({ available: true, received: false, closed: false });
    await payout("u1");
    expect((await status()).body).toEqual({ available: false, received: true, closed: false });
    // un autre pionnier voit toujours le bouton
    expect((await status("u2")).body.available).toBe(true);
  });

  it("masqué pour tout le monde quand les 5 pionniers sont servis", async () => {
    for (const u of ["u1", "u2", "u3", "u4", "u5"]) await payout(u);
    expect((await status("u6")).body).toEqual({ available: false, received: false, closed: false });
  });

  it("masqué après clôture, et le bloc de paiement est signalé comme clos", async () => {
    state.t.settings.push({ key: "testnet_tests_closed", value: "1" });
    expect((await status()).body).toEqual({ available: false, received: false, closed: true });
  });

  it("masqué quand TESTNET_PAYOUT n'est pas activé", async () => {
    config.TESTNET_PAYOUT = "";
    expect((await status()).body.available).toBe(false);
  });
});

describe("notification d'accueil", () => {
  it("une seule fois par compte", async () => {
    await maybeNotifyTestnet("u1");
    await maybeNotifyTestnet("u1");
    expect(state.t.notifications.filter((n: any) => n.userId === "u1" && n.title === TESTNET_NOTIF_TITLE)).toHaveLength(1);
  });

  it("aucune notification si clos, plein ou désactivé", async () => {
    config.TESTNET_PAYOUT = "";
    await maybeNotifyTestnet("u1");
    config.TESTNET_PAYOUT = "1";
    state.t.settings.push({ key: "testnet_tests_closed", value: "1" });
    await maybeNotifyTestnet("u2");
    state.t.settings = [];
    for (const u of ["u1", "u2", "u3", "u4", "u5"]) await payout(u);
    state.t.notifications = [];
    await maybeNotifyTestnet("u6");
    expect(state.t.notifications).toHaveLength(0);
  });
});
