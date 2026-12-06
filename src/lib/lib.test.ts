import { describe, expect, it } from "vitest";
import { dayKey, dayKeysBetween, isoToLocalInput, localInputToIso, monthGrid, parseMonth, shiftMonth } from "./time";
import { formatCents, formatTime, monthTitle } from "./format";
import { accessLevel, parseRoles } from "./roles";

describe("čas (Europe/Bratislava)", () => {
  it("zima: UTC+1", () => {
    expect(localInputToIso("2027-01-15T19:00")).toBe("2027-01-15T18:00:00.000Z");
  });
  it("leto: UTC+2", () => {
    expect(localInputToIso("2027-07-15T19:00")).toBe("2027-07-15T17:00:00.000Z");
  });
  it("tam a späť", () => {
    expect(isoToLocalInput(localInputToIso("2027-03-28T20:30"))).toBe("2027-03-28T20:30");
  });
  it("deň podľa slovenského času, nie UTC", () => {
    expect(dayKey("2027-01-15T23:30:00Z")).toBe("2027-01-16");
  });
  it("mesačná mriežka začína pondelkom a má 42 dní", () => {
    const g = monthGrid(2026, 12); // 1. 12. 2026 je utorok
    expect(g.days).toHaveLength(42);
    expect(g.days[0].key).toBe("2026-11-30");
    expect(g.days[1]).toMatchObject({ key: "2026-12-01", day: 1, inMonth: true });
  });
  it("posun mesiaca cez rok", () => {
    expect(shiftMonth(2026, 12, 1)).toBe("2027-01");
    expect(shiftMonth(2027, 1, -1)).toBe("2026-12");
  });
  it("parseMonth odmietne nezmysel", () => {
    expect(parseMonth("2027-13", new Date("2026-12-05T10:00:00Z"))).toEqual({ year: 2026, month: 12 });
  });
  it("viacdňová aktivita", () => {
    expect(dayKeysBetween("2027-01-10T08:00:00Z", "2027-01-12T10:00:00Z")).toEqual(["2027-01-10", "2027-01-11", "2027-01-12"]);
    expect(dayKeysBetween("2027-01-10T08:00:00Z", "2027-01-10T10:00:00Z")).toEqual(["2027-01-10"]);
  });
});

describe("formátovanie", () => {
  it("sumy v centoch", () => {
    expect(formatCents(123450).replace(/\s/g, " ")).toBe("1 234,50 €");
  });
  it("čas", () => {
    expect(formatTime("2027-01-15T18:00:00Z")).toBe("19:00");
  });
  it("mesiac", () => {
    expect(monthTitle(2026, 11)).toBe("November 2026");
  });
});

describe("úlohy", () => {
  it("vyššia úloha vyhráva", () => {
    expect(accessLevel(["produkcia", "herec"])).toBe(2);
    expect(accessLevel(["host", "manazer"])).toBe(3);
    expect(accessLevel(["hudobnik"])).toBe(1);
    expect(accessLevel([])).toBe(0);
  });
  it("parseRoles ignoruje neznáme", () => {
    expect(parseRoles(["herec", "admin", "herec"])).toEqual(["herec"]);
  });
});
