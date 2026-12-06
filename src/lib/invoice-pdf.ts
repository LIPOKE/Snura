/** Podklad k faktúre (PDF) – komu, za čo, suma. Faktúru vystavuje člen sám (SPEC 7). */
import fontkit from "@pdf-lib/fontkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";

export type InvoiceParty = { name: string; lines: string[] };
export type InvoiceData = {
  title: string; // „Podklad k faktúre – október 2026“
  supplier: InvoiceParty; // člen
  customer: InvoiceParty; // objednávateľ
  iban: string | null;
  items: { date: string; label: string; amount: string }[];
  total: string;
  note: string;
  issued: string;
};

let fonts: { regular: Uint8Array; bold: Uint8Array } | null = null;
function loadFonts() {
  if (!fonts) {
    const dir = path.join(process.cwd(), "src", "assets", "fonts");
    fonts = { regular: readFileSync(path.join(dir, "DejaVuSans.ttf")), bold: readFileSync(path.join(dir, "DejaVuSans-Bold.ttf")) };
  }
  return fonts;
}

const INK = rgb(0.1, 0.09, 0.13);
const MUTED = rgb(0.45, 0.43, 0.5);

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) > width && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

export async function renderInvoicePdf(d: InvoiceData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const f = loadFonts();
  const regular = await pdf.embedFont(f.regular, { subset: true });
  const bold = await pdf.embedFont(f.bold, { subset: true });
  pdf.setTitle(d.title);
  pdf.setCreator("Šnúra");

  let page: PDFPage = pdf.addPage([595.28, 841.89]); // A4
  const M = 56;
  const W = 595.28 - 2 * M;
  let y = 841.89 - M;
  const text = (s: string, x: number, size = 10, font = regular, color = INK) => page.drawText(s, { x, y, size, font, color });
  const ensure = (h: number) => {
    if (y - h < M) {
      page = pdf.addPage([595.28, 841.89]);
      y = 841.89 - M;
    }
  };

  text(d.title, M, 18, bold);
  y -= 16;
  text(`Vystavené ${d.issued}`, M, 9, regular, MUTED);
  y -= 34;

  const colW = W / 2;
  const partyY = y;
  for (const [i, [label, p]] of ([["Dodávateľ (vystavuje faktúru)", d.supplier], ["Odberateľ", d.customer]] as const).entries()) {
    y = partyY;
    const x = M + i * colW;
    text(label.toUpperCase(), x, 8, bold, MUTED);
    y -= 15;
    text(p.name, x, 11, bold);
    for (const l of p.lines) {
      y -= 14;
      text(l, x, 10);
    }
  }
  y -= 18;
  if (d.iban) {
    text(`IBAN dodávateľa: ${d.iban}`, M, 10);
    y -= 26;
  } else y -= 8;

  // tabuľka
  const cDate = M, cLabel = M + 80, cAmount = M + W;
  text("Dátum", cDate, 9, bold, MUTED);
  text("Za čo", cLabel, 9, bold, MUTED);
  page.drawText("Suma", { x: cAmount - bold.widthOfTextAtSize("Suma", 9), y, size: 9, font: bold, color: MUTED });
  y -= 8;
  page.drawLine({ start: { x: M, y }, end: { x: M + W, y }, thickness: 0.7, color: MUTED });
  y -= 16;
  for (const it of d.items) {
    const lines = wrap(it.label, regular, 10, W - 80 - 90);
    ensure(lines.length * 13 + 8);
    text(it.date, cDate, 10);
    page.drawText(it.amount, { x: cAmount - regular.widthOfTextAtSize(it.amount, 10), y, size: 10, font: regular, color: INK });
    for (const [j, l] of lines.entries()) {
      if (j) y -= 13;
      text(l, cLabel, 10);
    }
    y -= 18;
  }
  page.drawLine({ start: { x: M, y: y + 8 }, end: { x: M + W, y: y + 8 }, thickness: 0.7, color: MUTED });
  y -= 10;
  text("Spolu", cLabel, 11, bold);
  page.drawText(d.total, { x: cAmount - bold.widthOfTextAtSize(d.total, 12), y, size: 12, font: bold, color: INK });
  y -= 36;
  for (const l of wrap(d.note, regular, 9, W)) {
    ensure(12);
    text(l, M, 9, regular, MUTED);
    y -= 12;
  }
  return pdf.save();
}
