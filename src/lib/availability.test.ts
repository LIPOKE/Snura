import { describe, expect, it } from "vitest";
import { availability, dayWindow, parseHm } from "./availability";

describe("availability", () => {
  it("parseHm", () => {
    expect(parseHm("19:00")).toBe(1140);
    expect(parseHm("7:30")).toBe(450);
    expect(parseHm("25:00")).toBeNull();
    expect(parseHm("x")).toBeNull();
  });

  it("okno v slovenskom čase, aj cez polnoc", () => {
    const w = dayWindow("2027-01-15", "19:00", "23:00");
    expect(new Date(w.start).toISOString()).toBe("2027-01-15T18:00:00.000Z");
    expect(new Date(w.end).toISOString()).toBe("2027-01-15T22:00:00.000Z");
    const n = dayWindow("2027-07-15", "22:00", "01:00");
    expect(new Date(n.start).toISOString()).toBe("2027-07-15T20:00:00.000Z");
    expect(new Date(n.end).toISOString()).toBe("2027-07-15T23:00:00.000Z");
  });

  it("počíta voľných členov podľa prekryvu", () => {
    const busy = [
      { userId: "a", starts: "2027-01-15T17:00:00Z", ends: "2027-01-15T18:30:00Z" }, // prekrýva 19:00 SK
      { userId: "b", starts: "2027-01-15T10:00:00Z", ends: "2027-01-15T18:00:00Z" }, // končí presne na začiatku
      { userId: "c", starts: "2027-01-14T08:00:00Z", ends: "2027-01-17T08:00:00Z" }, // viacdňová
    ];
    const r = availability(["2027-01-15", "2027-01-17"], ["a", "b", "c"], busy, "19:00", "23:00");
    expect(r.get("2027-01-15")).toEqual({ free: ["b"], busy: ["a", "c"] });
    expect(r.get("2027-01-17")).toEqual({ free: ["a", "b", "c"], busy: [] });
  });
});
