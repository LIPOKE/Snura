/** Zmluvy z nahranej predlohy (.docx) so značkami {meno}, {#polozky}…{/polozky} – docxtemplater. */
import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";

export const CONTRACT_TAGS: Record<string, string> = {
  meno: "meno a priezvisko člena",
  adresa: "adresa člena",
  datum_narodenia: "dátum narodenia",
  iban: "IBAN",
  obchodne_meno: "obchodné meno (ak je)",
  ico: "IČO člena",
  dic: "DIČ člena",
  email: "e-mail člena",
  telefon: "telefón člena",
  uloha: "úloha (herec, hudobník…)",
  objednavatel: "objednávateľ (názov)",
  objednavatel_adresa: "sídlo objednávateľa",
  objednavatel_ico: "IČO objednávateľa",
  objednavatel_dic: "DIČ objednávateľa",
  objednavatel_zastupca: "kto podpisuje za objednávateľa",
  skupina: "názov skupiny",
  obdobie: "obdobie, napr. október 2026 alebo dátum podujatia",
  datum_vystavenia: "dátum vystavenia",
  suma_spolu: "súčet odmien",
  polozky: "tabuľka podujatí – {#polozky} … {/polozky}",
};
export const ITEM_TAGS: Record<string, string> = {
  datum: "dátum podujatia",
  podujatie: "názov podujatia",
  miesto: "miesto a mesto",
  odmena: "odmena (jedna suma)",
};

export type ContractItem = { datum: string; podujatie: string; miesto: string; odmena: string };
export type ContractData = {
  meno: string; adresa: string; datum_narodenia: string; iban: string; obchodne_meno: string; ico: string; dic: string;
  email: string; telefon: string; uloha: string;
  objednavatel: string; objednavatel_adresa: string; objednavatel_ico: string; objednavatel_dic: string; objednavatel_zastupca: string;
  skupina: string; obdobie: string; datum_vystavenia: string; suma_spolu: string;
  polozky: ContractItem[];
};

export type TemplateCheck = { ok: boolean; tags: string[]; unknown: string[]; errors: string[] };

type DxtError = { properties?: { errors?: { properties?: { explanation?: string } ; message?: string }[]; explanation?: string } ; message?: string };

function errorMessages(e: unknown): string[] {
  const err = e as DxtError;
  const list = err.properties?.errors?.map((x) => x.properties?.explanation ?? x.message ?? "Chyba v predlohe");
  return list?.length ? list : [err.properties?.explanation ?? err.message ?? "Súbor nie je platný .docx"];
}

type Scope = Record<string, unknown>;

function load(buf: Buffer | Uint8Array, onTag?: (tag: string) => void) {
  const zip = new PizZip(buf);
  return new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: () => "",
    parser: (tag: string) => {
      onTag?.(tag.trim());
      return { get: (scope: unknown) => (tag.trim() === "." ? scope : (scope as Scope)?.[tag.trim()]) };
    },
  });
}

/** Skontroluje predlohu: dá sa načítať, aké značky používa, ktoré nepoznáme. */
export function inspectTemplate(buf: Buffer | Uint8Array): TemplateCheck {
  try {
    const found = new Set<string>();
    load(buf, (t) => found.add(t));
    const tags = [...found];
    const unknown = tags.filter((t) => !(t in CONTRACT_TAGS) && !(t in ITEM_TAGS)).sort();
    return { ok: unknown.length === 0, tags, unknown, errors: [] };
  } catch (e) {
    return { ok: false, tags: [], unknown: [], errors: errorMessages(e) };
  }
}

export function renderContract(buf: Buffer | Uint8Array, data: ContractData): Buffer {
  const doc = load(buf);
  doc.render(data);
  return doc.getZip().generate({ type: "nodebuffer", compression: "DEFLATE" }) as Buffer;
}
