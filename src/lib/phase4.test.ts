import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { docxText, makeDocx, SAMPLE_TEMPLATE } from "../../tests/fixtures/docx";
import { inspectTemplate, renderContract, type ContractData } from "./contract";
import { renderInvoicePdf } from "./invoice-pdf";
import { composeMail, mailtoHref } from "./mail";
import { eventFeeDocs, eventMonthKey, isMonthEndSoon, monthlyStatements, slug, type MonthEvent } from "./monthly";

const ev = (id: string, startsAt: string, extra: Partial<MonthEvent> = {}): MonthEvent => ({
  id, title: `Show ${id}`, startsAt, city: "Nitra", venue: "Kino", status: "vyuctovane", productionUserId: null, productionFeeCents: 0, ...extra,
});

describe("mesačné výkazy", () => {
  it("jedna suma za podujatie, súčet, poradie podľa dátumu; nevyúčtované sa nepočíta", () => {
    const events = [ev("b", "2026-10-20T18:00:00Z", { productionUserId: "peter", productionFeeCents: 20_000 }), ev("a", "2026-10-05T18:00:00Z"), ev("c", "2026-10-25T18:00:00Z", { status: "odohrane" })];
    const payouts = [
      { eventId: "a", userId: "jana", payoutCents: 23_030 },
      { eventId: "b", userId: "jana", payoutCents: 15_000 },
      { eventId: "b", userId: "peter", payoutCents: 15_000 },
      { eventId: "c", userId: "jana", payoutCents: 99_999 },
    ];
    const r = monthlyStatements(events, payouts);
    const jana = r.find((s) => s.userId === "jana")!;
    expect(jana.items.map((i) => [i.eventId, i.amountCents])).toEqual([["a", 23_030], ["b", 15_000]]);
    expect(jana.totalCents).toBe(38_030);
    expect(jana.items[0].place).toBe("Kino, Nitra");
    expect(r.find((s) => s.userId === "peter")!.items).toEqual([expect.objectContaining({ eventId: "b", amountCents: 35_000 })]);
  });

  it("hudobník a hosť: len potvrdená účasť a vyplnený honorár", () => {
    const e = { musicianUserId: "lucia", guestUserId: "host", status: "potvrdene" };
    expect(eventFeeDocs(e, { musicianFeeCents: 25_000, guestFeeCents: 15_000 }, ["lucia"])).toEqual([{ userId: "lucia", role: "hudobnik", amountCents: 25_000 }]);
    expect(eventFeeDocs(e, { musicianFeeCents: 0, guestFeeCents: 15_000 }, ["lucia", "host"])).toEqual([{ userId: "host", role: "host", amountCents: 15_000 }]);
    expect(eventFeeDocs({ ...e, status: "zrusene" }, { musicianFeeCents: 1, guestFeeCents: 1 }, ["lucia", "host"])).toEqual([]);
    expect(eventFeeDocs(e, null, ["lucia"])).toEqual([]);
  });

  it("mesiac podľa slovenského času, slug, koniec mesiaca", () => {
    expect(eventMonthKey("2026-09-30T22:30:00Z")).toBe("2026-10");
    expect(slug("Jana Herečková-Šimková")).toBe("jana-hereckova-simkova");
    expect(isMonthEndSoon(new Date("2026-10-25T10:00:00Z"))).toBe(true);
    expect(isMonthEndSoon(new Date("2026-10-24T10:00:00Z"))).toBe(false);
  });
});

const data: ContractData = {
  meno: "Jana Herečka", adresa: "Hlavná 1, Nitra", datum_narodenia: "1. 2. 1990", iban: "SK31 1200 0000 1987 4263 7541",
  obchodne_meno: "", ico: "", dic: "", email: "jana@x.sk", telefon: "", uloha: "herec",
  objednavatel: "Šnúra s.r.o.", objednavatel_adresa: "Bratislava", objednavatel_ico: "12345678", objednavatel_dic: "", objednavatel_zastupca: "Peter",
  skupina: "Turné", obdobie: "október 2026", datum_vystavenia: "31. 10. 2026", suma_spolu: "380,30 €",
  polozky: [
    { datum: "5. 10. 2026", podujatie: "Show a", miesto: "Kino, Nitra", odmena: "230,30 €" },
    { datum: "20. 10. 2026", podujatie: "Show b", miesto: "Kino, Nitra", odmena: "150,00 €" },
  ],
};

describe("zmluva z predlohy", () => {
  it("kontrola predlohy: známe aj neznáme značky, poškodený súbor", () => {
    expect(inspectTemplate(makeDocx(SAMPLE_TEMPLATE))).toMatchObject({ ok: true, unknown: [] });
    const bad = inspectTemplate(makeDocx(["{meno} {priezvisko}", "{#polozky}{cena}{/polozky}"]));
    expect(bad.ok).toBe(false);
    expect(bad.unknown).toEqual(["cena", "priezvisko"]);
    const broken = inspectTemplate(makeDocx(["{meno"]));
    expect(broken.ok).toBe(false);
    expect(broken.errors.length).toBeGreaterThan(0);
    expect(inspectTemplate(Buffer.from("nie je docx")).ok).toBe(false);
  });

  it("vyplní údaje a tabuľku podujatí", () => {
    const text = docxText(renderContract(makeDocx(SAMPLE_TEMPLATE), data));
    expect(text).toContain("Umelec: Jana Herečka, nar. 1. 2. 1990, bytom Hlavná 1, Nitra");
    expect(text).toContain("5. 10. 2026 | Show a | Kino, Nitra | 230,30 €");
    expect(text).toContain("20. 10. 2026 | Show b | Kino, Nitra | 150,00 €");
    expect(text).toContain("Spolu: 380,30 €");
    expect(text).not.toContain("{");
  });
});

describe("podklad k faktúre a e-mail", () => {
  it("PDF s diakritikou sa dá načítať", async () => {
    const bytes = await renderInvoicePdf({
      title: "Podklad k faktúre – október 2026",
      supplier: { name: "Lucia Hudobníčka", lines: ["Šancová 5, Žilina", "IČO 87654321"] },
      customer: { name: "Šnúra s.r.o.", lines: ["Bratislava"] },
      iban: "SK31 1200 0000 1987 4263 7541",
      items: [{ date: "12. 10. 2026", label: "Hudobný sprievod – Stand-up Nitra, Kino", amount: "250,00 €" }],
      total: "250,00 €",
      note: "Faktúru vystavuje dodávateľ.",
      issued: "31. 10. 2026",
    });
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toBe("Podklad k faktúre – október 2026");
  });

  it("e-mail a mailto odkaz", () => {
    const m = composeMail({ firstName: "Jana", groupName: "Turné", documentType: "zmluva", periodLabel: "október 2026", total: "380,30 €", managerName: "Peter" });
    expect(m.subject).toBe("Turné: zmluva – október 2026");
    expect(m.body).toContain("Ahoj Jana,");
    expect(m.body).toContain("Suma spolu: 380,30 €.");
    expect(mailtoHref("jana@x.sk", "a b", "č")).toBe("mailto:jana%40x.sk?subject=a%20b&body=%C4%8D");
  });
});

import { budgetYear } from "./budget";

describe("budget", () => {
  it("prenos z minulých rokov, súčty podľa typu, stav po mesiacoch", () => {
    const rows = [
      { id: "1", entry_date: "2025-12-01", type: "zvysok" as const, amount_cents: 10_000, description: null, event_id: null },
      { id: "2", entry_date: "2025-06-01", type: "zrusene" as const, amount_cents: -15_000, description: null, event_id: null },
      { id: "3", entry_date: "2026-10-05", type: "zvysok" as const, amount_cents: 1_871, description: null, event_id: null },
      { id: "4", entry_date: "2026-10-20", type: "zrusene" as const, amount_cents: -8_000, description: null, event_id: null },
      { id: "5", entry_date: "2026-03-01", type: "vydavok" as const, amount_cents: -2_000, description: "web", event_id: null },
      { id: "7", entry_date: "2026-10-12", type: "zvysok" as const, amount_cents: 0, description: null, event_id: null },
      { id: "6", entry_date: "2027-01-01", type: "zvysok" as const, amount_cents: 99_999, description: null, event_id: null },
    ];
    const b = budgetYear(rows, 2026);
    expect(b.carryOver).toBe(-5_000); // záporný zostatok sa prenáša
    expect(b.byType).toEqual({ zvysok: 1_871, zrusene: -8_000, prenos: 0, vydavok: -2_000 });
    expect(b.balance).toBe(-13_129);
    expect(b.months[2]).toEqual({ month: 3, netCents: -2_000, balanceCents: -7_000 });
    expect(b.months[9].netCents).toBe(-6_129);
    expect(b.entries.map((e) => e.id)).toEqual(["4", "3", "5"]);
  });
});
