import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import { config } from "./config.js";
import { ISSUER } from "./issuer.js";

// Les polices standard des PDF ne contiennent pas « π » : les montants s'écrivent « Pi ».
const clean = (t: string) => t.replace(/π/g, "Pi");
const fmt = (n: number | string) => `${Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 7 })} Pi`;
const dateFr = (d: Date | string) => new Date(d).toLocaleDateString("fr-FR");

const GREEN = "#1f4a3c";
const GREY = "#666666";
const here = path.dirname(fileURLToPath(import.meta.url));
const LOGO_PATHS = [
  path.resolve(here, "../../web/public/logo-grand.png"),
  path.resolve(here, "../../web/dist/logo-grand.png"),
];

type Doc = InstanceType<typeof PDFDocument>;

function render(build: (doc: Doc) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    build(doc);
    doc.end();
  });
}

function header(doc: Doc, title: string, number: string, lines: string[]) {
  const logo = LOGO_PATHS.find((p) => fs.existsSync(p));
  if (logo) doc.image(logo, 48, 40, { width: 64 });
  doc.fillColor(GREEN).font("Helvetica-Bold").fontSize(18).text(ISSUER.appli, 124, 44);
  doc.fillColor(GREY).font("Helvetica").fontSize(9).text(`${ISSUER.nom} - ${ISSUER.pays}`, 124, 68);
  doc.text(ISSUER.email, 124, 80);
  doc.fillColor(GREEN).font("Helvetica-Bold").fontSize(20).text(title, 340, 44, { width: 207, align: "right" });
  doc.fillColor("#000").fontSize(10).text(`N° ${number}`, 340, 70, { width: 207, align: "right" });
  doc.font("Helvetica").fontSize(9).fillColor(GREY);
  lines.forEach((l, i) => doc.text(clean(l), 340, 84 + i * 12, { width: 207, align: "right" }));
  doc.moveTo(48, 118).lineTo(547, 118).strokeColor(GREEN).lineWidth(1.5).stroke();
  doc.y = 132;
  doc.x = 48;
}

function footer(doc: Doc) {
  doc.fillColor(GREY).font("Helvetica").fontSize(8).text(
    "Application indépendante, non affiliée à Pi Network ni approuvée par lui.",
    48,
    doc.page.height - 72,
    { width: 499, align: "center" },
  );
}

function block(doc: Doc, title: string, rows: [string, string | null | undefined][]) {
  doc.fillColor(GREEN).font("Helvetica-Bold").fontSize(10).text(title.toUpperCase(), 48, doc.y + 6);
  doc.moveDown(0.3);
  for (const [k, v] of rows) {
    if (!v) continue;
    doc.fillColor(GREY).font("Helvetica").fontSize(9).text(`${k} : `, 48, doc.y, { continued: true });
    doc.fillColor("#000").text(clean(v));
  }
}

interface Row {
  label: string;
  detail?: string | null;
  qty: number;
  unit: number;
  total: number;
}

function table(doc: Doc, rows: Row[]) {
  const x = [48, 300, 355, 450];
  const drawHead = () => {
    const y = doc.y;
    doc.rect(48, y, 499, 18).fill(GREEN);
    doc.fillColor("#fff").font("Helvetica-Bold").fontSize(9);
    doc.text("Désignation", x[0] + 6, y + 5, { width: 240 });
    doc.text("Qté", x[1], y + 5, { width: 45, align: "right" });
    doc.text("Prix unitaire", x[2], y + 5, { width: 90, align: "right" });
    doc.text("Total", x[3], y + 5, { width: 91, align: "right" });
    doc.y = y + 22;
  };
  doc.moveDown(0.6);
  drawHead();
  rows.forEach((r, i) => {
    const h = r.detail ? 30 : 18;
    if (doc.y + h > doc.page.height - 120) {
      footer(doc);
      doc.addPage();
      doc.y = 48;
      drawHead();
    }
    const y = doc.y;
    if (i % 2 === 0) doc.rect(48, y - 2, 499, h).fill("#f3f0e8");
    doc.fillColor("#000").font("Helvetica").fontSize(9).text(clean(r.label), x[0] + 6, y + 2, { width: 240 });
    if (r.detail) doc.fillColor(GREY).fontSize(8).text(clean(r.detail), x[0] + 6, y + 14, { width: 240 });
    doc.fillColor("#000").fontSize(9);
    doc.text(String(r.qty), x[1], y + 2, { width: 45, align: "right" });
    doc.text(fmt(r.unit), x[2], y + 2, { width: 90, align: "right" });
    doc.text(fmt(r.total), x[3], y + 2, { width: 91, align: "right" });
    doc.y = y + h;
  });
}

function totalLine(doc: Doc, label: string, amount: number | string) {
  doc.moveDown(0.4);
  const y = doc.y;
  doc.moveTo(300, y).lineTo(547, y).strokeColor(GREEN).lineWidth(1).stroke();
  doc.fillColor(GREEN).font("Helvetica-Bold").fontSize(12).text(label, 300, y + 6, { width: 120 });
  doc.text(fmt(amount), 420, y + 6, { width: 127, align: "right" });
  doc.y = y + 30;
  doc.x = 48;
}

export interface QuotePdfData {
  quoteNumber: string;
  sentAt: Date | null;
  validUntil: Date | null;
  customerName: string;
  phone: string;
  username?: string | null;
  furnitureType: string;
  description: string;
  dimensions?: string | null;
  wood?: string | null;
  finish?: string | null;
  lines: { designation: string; detail?: string; quantity: number; unitPricePi: number }[];
  totalPi: number;
  delayDays: number | null;
  warranty?: string | null;
  notes?: string | null;
  delivery?: { name?: string | null; phone?: string | null; city?: string | null; address?: string | null } | null;
}

export function quotePdf(q: QuotePdfData) {
  return render((doc) => {
    header(doc, "DEVIS", q.quoteNumber, [
      `Émis le ${q.sentAt ? dateFr(q.sentAt) : dateFr(new Date())}`,
      q.validUntil ? `Valable jusqu'au ${dateFr(q.validUntil)}` : "",
    ]);
    block(doc, "Client", [
      ["Nom", q.customerName],
      ["Téléphone", q.phone],
      ["Compte Pi", q.username],
      [
        "Livraison",
        q.delivery?.address ? [q.delivery.address, q.delivery.city].filter(Boolean).join(", ") : null,
      ],
    ]);
    block(doc, "Objet du devis", [
      ["Ouvrage", q.furnitureType],
      ["Dimensions", q.dimensions],
      ["Essence de bois", q.wood],
      ["Finition", q.finish],
      ["Demande du client", q.description],
    ]);
    table(
      doc,
      q.lines.map((l) => ({
        label: l.designation,
        detail: l.detail,
        qty: l.quantity,
        unit: l.unitPricePi,
        total: Math.round(l.quantity * l.unitPricePi * 1e7) / 1e7,
      })),
    );
    totalLine(doc, "TOTAL", q.totalPi);
    block(doc, "Conditions", [
      ["Délai de fabrication", q.delayDays ? `${q.delayDays} jours après acceptation et paiement` : null],
      ["Paiement", "intégral en Pi, dans l'application, à l'acceptation du devis"],
      ["Validité", q.validUntil ? `jusqu'au ${dateFr(q.validUntil)}` : null],
      ["Garantie", q.warranty],
      ["Remarques", q.notes],
    ]);
    doc.moveDown(1.2);
    doc.fillColor("#000").font("Helvetica-Oblique").fontSize(9).text(
      "Bon pour accord : le client accepte ce devis en réglant son montant en Pi dans l'application.",
      48,
      doc.y,
      { width: 499 },
    );
    footer(doc);
  });
}

export interface ReceiptPdfData {
  number: string;
  paidAt: Date | null;
  amount: number | string;
  kind: "ORDER" | "QUOTE_FEE" | "QUOTE_SERVICE";
  customer: string;
  txid?: string | null;
  quoteNumber?: string | null;
  quoteLabel?: string | null;
  items?: { name: string; quantity: number; unitPrice: number | string }[];
  delivery?: { mode?: string | null; name?: string | null; phone?: string | null; city?: string | null; address?: string | null; note?: string | null } | null;
}

export function receiptPdf(r: ReceiptPdfData) {
  return render((doc) => {
    header(doc, "REÇU", r.number, [`Payé le ${r.paidAt ? dateFr(r.paidAt) : "-"}`, `Réseau : ${config.PI_NETWORK_LABEL}`]);
    block(doc, "Client", [["Compte Pi", r.customer]]);
    if (r.kind === "ORDER" && r.items?.length) {
      table(
        doc,
        r.items.map((i) => ({
          label: i.name,
          qty: i.quantity,
          unit: Number(i.unitPrice),
          total: Math.round(Number(i.unitPrice) * i.quantity * 1e7) / 1e7,
        })),
      );
    } else {
      block(doc, "Objet", [
        [
          "Paiement",
          r.kind === "QUOTE_FEE"
            ? `Frais de devis${r.quoteLabel ? ` - ${r.quoteLabel}` : ""}`
            : `Prestation selon devis ${r.quoteNumber ?? ""}${r.quoteLabel ? ` - ${r.quoteLabel}` : ""}`,
        ],
      ]);
    }
    totalLine(doc, "TOTAL PAYÉ", r.amount);
    if (r.delivery) {
      block(doc, "Livraison", [
        ["Mode", r.delivery.mode === "PICKUP" ? "Retrait à l'atelier" : "Livraison"],
        ["Destinataire", r.delivery.name],
        ["Téléphone", r.delivery.phone],
        ["Adresse", [r.delivery.address, r.delivery.city].filter(Boolean).join(", ")],
        ["Précisions", r.delivery.note],
      ]);
    }
    block(doc, "Transaction Pi", [["Identifiant (txid)", r.txid ?? "-"]]);
    if (/test/i.test(config.PI_NETWORK_LABEL)) {
      doc.moveDown(0.8);
      doc.fillColor(GREY).font("Helvetica-Oblique").fontSize(8).text(
        "Paiement effectué sur le réseau de test (Testnet) : il n'a pas de valeur réelle.",
        48,
        doc.y,
        { width: 499 },
      );
    }
    footer(doc);
  });
}
