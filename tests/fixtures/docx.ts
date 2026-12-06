/** Minimálny .docx pre testy (predloha zmluvy so značkami). */
import PizZip from "pizzip";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function makeDocx(paragraphs: string[]): Buffer {
  const zip = new PizZip();
  zip.file(
    "[Content_Types].xml",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    "_rels/.rels",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  const body = paragraphs.map((p) => `<w:p><w:r><w:t xml:space="preserve">${esc(p)}</w:t></w:r></w:p>`).join("");
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
  );
  return zip.generate({ type: "nodebuffer" }) as Buffer;
}

/** Text dokumentu (odseky oddelené novým riadkom). */
export function docxText(buf: Buffer | Uint8Array): string {
  const xml = new PizZip(buf).file("word/document.xml")!.asText();
  return xml
    .split("</w:p>")
    .map((p) => p.replace(/<[^>]+>/g, ""))
    .filter(Boolean)
    .join("\n")
    .replace(/&amp;/g, "&");
}

export const SAMPLE_TEMPLATE = [
  "ZMLUVA O UMELECKEJ ČINNOSTI",
  "Objednávateľ: {objednavatel}, {objednavatel_adresa}, IČO {objednavatel_ico}",
  "Umelec: {meno}, nar. {datum_narodenia}, bytom {adresa}, IBAN {iban}",
  "Obdobie: {obdobie}",
  "{#polozky}",
  "{datum} | {podujatie} | {miesto} | {odmena}",
  "{/polozky}",
  "Spolu: {suma_spolu}",
  "V Bratislave {datum_vystavenia}",
];
