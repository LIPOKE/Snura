import { describe, expect, it } from "vitest";
import { centsToInput, parseDecimal, parseEuroToCents } from "./money";

describe("parseEuroToCents", () => {
  it.each([
    ["2700", 270_000],
    ["2 700", 270_000],
    ["1 234,50", 123_450],
    ["1234.5", 123_450],
    ["250 €", 25_000],
    ["0,05", 5],
    ["", 0],
  ])("%s → %i", (input, cents) => expect(parseEuroToCents(input)).toBe(cents));

  it.each(["abc", "-5", "1,234", "12,345"])("neplatné: %s", (input) => expect(parseEuroToCents(input)).toBeNull());
});

describe("centsToInput / parseDecimal", () => {
  it("formát do vstupu", () => {
    expect(centsToInput(123_450)).toBe("1234,50");
    expect(centsToInput(25_000)).toBe("250");
    expect(centsToInput(0)).toBe("");
  });
  it("desatinné čísla", () => {
    expect(parseDecimal("6,5")).toBe(6.5);
    expect(parseDecimal("x")).toBeNull();
  });
});
