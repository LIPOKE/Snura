import { describe, expect, it } from "vitest";
import { buildCalendar, foldLine, icalDate, icalEscape } from "./ical";

describe("ical", () => {
  it("escape a dátum", () => {
    expect(icalEscape("Kino, Nitra; a\\b\nďalej")).toBe("Kino\\, Nitra\; a\\\\b\\nďalej");
    expect(icalDate("2027-01-15T18:00:00.000Z")).toBe("20270115T180000Z");
  });

  it("zalamuje dlhé riadky podľa oktetov", () => {
    const line = "DESCRIPTION:" + "ž".repeat(60);
    const folded = foldLine(line);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75);
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join("")).toBe(line);
  });

  it("zostaví kalendár s CRLF a predvoleným koncom", () => {
    const ics = buildCalendar("Šnúra", [{ uid: "e1@snura", title: "Predstavenie", starts: "2027-01-15T18:00:00Z", ends: null, location: "Nitra" }], new Date("2027-01-01T00:00:00Z"));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20270115T180000Z\r\nDTEND:20270115T200000Z");
    expect(ics).toContain("LOCATION:Nitra");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
});
