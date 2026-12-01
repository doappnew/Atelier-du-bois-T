// Base de données en mémoire, juste assez pour tester les routes de paiement sans PostgreSQL.
import Decimal from "decimal.js";

type Row = Record<string, any>;

export function createFakeDb() {
  const t: Record<string, Row[]> = {
    users: [
      { id: "u1", piUid: "pi-u1", username: "alice" },
      { id: "u2", piUid: "pi-u2", username: "bob" },
      { id: "u3", piUid: "pi-u3", username: "carl" },
      { id: "u4", piUid: "pi-u4", username: "dina" },
      { id: "u5", piUid: "pi-u5", username: "eric" },
      { id: "u6", piUid: "pi-u6", username: "fred" },
    ],
    payouts: [],
    settings: [],
    notifications: [],
    products: [],
    orders: [],
    payments: [],
    quotes: [],
    logs: [],
  };
  let seq = 0;
  const id = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;

  const isDec = (v: any) => v instanceof Decimal;
  const eq = (a: any, b: any) => {
    if (isDec(a) || isDec(b)) return a != null && b != null && new Decimal(a).equals(new Decimal(b));
    return (a ?? null) === (b ?? null);
  };
  const match = (rec: Row, where: Row = {}): boolean =>
    Object.entries(where).every(([k, v]) => {
      if (k === "OR") return (v as Row[]).some((w) => match(rec, w));
      if (k === "order") return match(t.orders.find((o) => o.id === rec.orderId) ?? {}, v);
      if (v && typeof v === "object" && !isDec(v)) {
        if ("in" in v) return v.in.includes(rec[k]);
        if ("not" in v) return v.not === null ? rec[k] != null : !eq(rec[k], v.not);
      }
      return eq(rec[k], v);
    });

  const table = (name: string, defaults: () => Row = () => ({}), pk?: string) => ({
    findFirst: async ({ where }: any = {}) => t[name].find((r) => match(r, where)) ?? null,
    findUnique: async ({ where }: any) => t[name].find((r) => match(r, where)) ?? null,
    findUniqueOrThrow: async ({ where }: any) => {
      const r = t[name].find((x) => match(x, where));
      if (!r) throw new Error("not found");
      return r;
    },
    findMany: async ({ where }: any = {}) => t[name].filter((r) => match(r, where)),
    create: async ({ data }: any) => {
      const { items, ...rest } = data;
      if (pk && t[name].some((x) => x[pk] === rest[pk])) throw new Error("Unique constraint failed");
      const r = { ...(pk ? {} : { id: id() }), ...defaults(), ...rest };
      t[name].push(r);
      return r;
    },
    count: async ({ where }: any = {}) => t[name].filter((r) => match(r, where)).length,
    update: async ({ where, data }: any) => {
      const r = t[name].find((x) => match(x, where));
      if (!r) throw new Error("not found");
      return Object.assign(r, data);
    },
    deleteMany: async ({ where }: any = {}) => {
      const keep = t[name].filter((r) => !match(r, where));
      const count = t[name].length - keep.length;
      t[name] = keep;
      return { count };
    },
    upsert: async ({ where, update, create }: any) => {
      const r = t[name].find((x) => match(x, where));
      if (r) return Object.assign(r, update);
      const n = { ...defaults(), ...create };
      t[name].push(n);
      return n;
    },
    updateMany: async ({ where, data }: any) => {
      const rows = t[name].filter((r) => match(r, where));
      rows.forEach((r) => Object.assign(r, data));
      return { count: rows.length };
    },
  });

  const db: Row = {
    user: table("users"),
    product: table("products"),
    order: table("orders", () => ({ status: "PENDING_PAYMENT" })),
    payment: table("payments", () => ({ status: "CREATED", piPaymentId: null, txid: null })),
    quoteRequest: table("quotes"),
    piTransaction: table("logs"),
    testnetPayout: table("payouts", () => ({ status: "PENDING", piPaymentId: null, txid: null, createdAt: new Date() }), "userId"),
    appSetting: table("settings", () => ({}), "key"),
    notification: table("notifications"),
  };
  db.$executeRaw = async () => 0;
  db.$transaction = async (fn: (tx: Row) => Promise<unknown>) => fn(db);
  return { db, t };
}
