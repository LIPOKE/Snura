import { describe, expect, it } from "vitest";
import { computeSettlement, roundDiv, travelCents, type SettlementInput } from "./settlement";

const JANA = "jana", MAREK = "marek", PETER = "peter", LUCIA = "lucia";

/** SPEC 6.5 */
const example: SettlementInput = {
  cooperation: "70_30",
  rentOrFixedCents: 0,
  ticketSeller: "my",
  ticketingShared: false,
  revenueCents: 270_000,
  ticketingCents: 13_500,
  adsCents: 12_000,
  musicianFeeCents: 25_000,
  guestFeeCents: 15_000,
  productionFeeCents: 20_000,
  otherExpensesCents: 26_500,
  travel: [
    { userId: JANA, km: 400, consumptionL100: 6.5, fuelPriceCents: 155 },
    { userId: MAREK, km: 400, consumptionL100: 5.2, fuelPriceCents: 149 },
  ],
  splitUserIds: [PETER, JANA, MAREK, LUCIA],
};

describe("SPEC 6.5 – testovacie príklady", () => {
  it("cestovné: Jana 80,30 € (40,30 + 40), Marek 70,99 €, spolu 151,29 €", () => {
    expect(travelCents(example.travel[0])).toEqual({ fuelCents: 4030, amortizationCents: 4000, totalCents: 8030 });
    expect(travelCents(example.travel[1]).totalCents).toBe(7099);
    expect(computeSettlement(example).travelTotalCents).toBe(15_129);
  });

  it("ticketing nie spoločný: náš príjem 1 890 €, zisk 618,71 €, podiel 150 €, budget 18,71 €, Jana 230,30 €", () => {
    const r = computeSettlement(example);
    expect(r.ourIncomeCents).toBe(189_000);
    expect(r.ticketingCostCents).toBe(13_500);
    expect(r.profitCents).toBe(61_871);
    expect(r.shareCents).toBe(15_000);
    expect(r.remainderCents).toBe(1_871);
    expect(r.payouts.find((p) => p.userId === JANA)).toEqual({ userId: JANA, shareCents: 15_000, travelCents: 8030, payoutCents: 23_030 });
  });

  it("ticketing spoločný: základ 2 565 €, náš príjem 1 795,50 €, zisk 659,21 €, podiel 150 €, budget 59,21 €", () => {
    const r = computeSettlement({ ...example, ticketingShared: true });
    expect(r.baseCents).toBe(256_500);
    expect(r.ourIncomeCents).toBe(179_550);
    expect(r.ticketingCostCents).toBe(0);
    expect(r.ticketingBeforeSplitCents).toBe(13_500);
    expect(r.profitCents).toBe(65_921);
    expect(r.shareCents).toBe(15_000);
    expect(r.remainderCents).toBe(5_921);
  });
});

describe("spôsoby spolupráce a ticketing", () => {
  it("80/20 – vyššie percento je naše", () => {
    expect(computeSettlement({ ...example, cooperation: "80_20" }).ourIncomeCents).toBe(216_000);
  });

  it("nájom: príjmy − nájom; spoločný ticketing sa pri nájme neuplatní", () => {
    const r = computeSettlement({ ...example, cooperation: "najom", rentOrFixedCents: 40_000, ticketingShared: true });
    expect(r.ourIncomeCents).toBe(230_000);
    expect(r.ticketingSharedApplied).toBe(false);
    expect(r.ticketingCostCents).toBe(13_500);
  });

  it("fixná suma nezávisí od príjmov", () => {
    expect(computeSettlement({ ...example, cooperation: "fixna", rentOrFixedCents: 100_000, revenueCents: 999_999 }).ourIncomeCents).toBe(100_000);
  });

  it("predáva spoluorganizátor → ticketing do vyúčtovania nevstupuje", () => {
    const r = computeSettlement({ ...example, ticketSeller: "oni", ticketingShared: true });
    expect(r.ticketingCostCents).toBe(0);
    expect(r.ticketingBeforeSplitCents).toBe(0);
    expect(r.ourIncomeCents).toBe(189_000);
  });
});

describe("rozdelenie", () => {
  it("strata → podiel 0, celá strata do budgetu, cestovné sa vypláca", () => {
    const r = computeSettlement({ ...example, revenueCents: 50_000 });
    expect(r.profitCents).toBeLessThan(0);
    expect(r.shareCents).toBe(0);
    expect(r.remainderCents).toBe(r.profitCents);
    expect(r.payouts.find((p) => p.userId === JANA)?.payoutCents).toBe(8030);
  });

  it("zisk menší ako 50 € na osobu → podiel 0, všetko do budgetu", () => {
    const r = computeSettlement({ ...example, revenueCents: 0, cooperation: "fixna", rentOrFixedCents: 15_129 + 13_500 + 12_000 + 25_000 + 15_000 + 20_000 + 26_500 + 19_999 });
    expect(r.profitCents).toBe(19_999);
    expect(r.shareCents).toBe(0);
    expect(r.remainderCents).toBe(19_999);
  });

  it("cestovné aj bez účasti na delení (napr. vodič, ktorý nie je v delení)", () => {
    const r = computeSettlement({ ...example, splitUserIds: [PETER, LUCIA] });
    expect(r.splitCount).toBe(2);
    expect(r.payouts.find((p) => p.userId === MAREK)).toMatchObject({ shareCents: 0, payoutCents: 7099 });
  });

  it("nikto v delení → všetko do budgetu", () => {
    const r = computeSettlement({ ...example, splitUserIds: [] });
    expect(r.shareCents).toBe(0);
    expect(r.remainderCents).toBe(r.profitCents);
  });

  it("súčet podielov a zvyšku je vždy zisk", () => {
    for (let rev = 0; rev <= 400_000; rev += 7_919) {
      for (const n of [1, 2, 3, 4, 5]) {
        const r = computeSettlement({ ...example, revenueCents: rev, splitUserIds: [PETER, JANA, MAREK, LUCIA, "x"].slice(0, n) });
        expect(r.shareCents * r.splitCount + r.remainderCents).toBe(r.profitCents);
        expect(r.shareCents % 5000).toBe(0);
        expect(r.remainderCents).toBeLessThan(r.profitCents > 0 ? 5000 * n : 1);
      }
    }
  });

  it("duplicitné ID v delení sa nepočítajú dvakrát", () => {
    expect(computeSettlement({ ...example, splitUserIds: [PETER, PETER, JANA] }).splitCount).toBe(2);
  });
});

describe("zaokrúhľovanie", () => {
  it("roundDiv – polovica od nuly", () => {
    expect(roundDiv(5, 10)).toBe(1);
    expect(roundDiv(4, 10)).toBe(0);
    expect(roundDiv(-5, 10)).toBe(-1);
    expect(roundDiv(-4, 10)).toBe(0);
  });
  it("palivo sa zaokrúhli na centy (30,992 € → 30,99 €)", () => {
    expect(travelCents({ km: 400, consumptionL100: 5.2, fuelPriceCents: 149 }).fuelCents).toBe(3099);
  });
  it("0 km → 0 €", () => {
    expect(travelCents({ km: 0, consumptionL100: 7, fuelPriceCents: 155 }).totalCents).toBe(0);
  });
});
