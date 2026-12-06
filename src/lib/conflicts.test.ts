import { describe, expect, it } from "vitest";
import { conflictText, eventEnd, findConflicts, formatSpan, overlaps, type Busy } from "./conflicts";
import { localInputToIso as t } from "./time";

describe("kolízie termínov", () => {
  it("prekryv; dotyk nie je kolízia", () => {
    expect(overlaps(t("2027-03-05T19:00"), t("2027-03-05T21:00"), t("2027-03-05T18:00"), t("2027-03-05T22:00"))).toBe(true);
    expect(overlaps(t("2027-03-05T19:00"), t("2027-03-05T21:00"), t("2027-03-05T21:00"), t("2027-03-05T22:00"))).toBe(false);
    expect(overlaps(t("2027-03-05T19:00"), t("2027-03-05T21:00"), t("2027-03-05T15:00"), t("2027-03-05T19:00"))).toBe(false);
  });

  it("koniec bez zadania = +2 h", () => {
    expect(eventEnd(t("2027-03-05T19:00"), null)).toBe(t("2027-03-05T21:00"));
  });

  it("zoskupí podľa člena, ignoruje vlastné podujatie a duplicity", () => {
    const busy: Busy[] = [
      { userId: "jana", starts: t("2027-03-05T18:00"), ends: t("2027-03-05T22:00"), title: null },
      { userId: "jana", starts: t("2027-03-05T18:00"), ends: t("2027-03-05T22:00"), title: null },
      { userId: "marek", starts: t("2027-03-05T19:00"), ends: t("2027-03-05T21:00"), title: "Stand-up", eventId: "e1" },
      { userId: "marek", starts: t("2027-03-06T10:00"), ends: t("2027-03-06T12:00"), title: null },
    ];
    const c = findConflicts(t("2027-03-05T19:30"), t("2027-03-05T21:30"), busy, "e1");
    expect([...c.keys()]).toEqual(["jana"]);
    expect(c.get("jana")).toHaveLength(1);
    expect(findConflicts(t("2027-03-05T19:30"), t("2027-03-05T21:30"), busy).get("marek")).toHaveLength(1);
  });

  it("text: cudzie len čas, názov len keď ho smie vidieť; iný deň s dátumom", () => {
    const day = "2027-03-05";
    expect(conflictText({ userId: "j", starts: t("2027-03-05T18:00"), ends: t("2027-03-05T22:00"), title: null }, day)).toBe("má obsadené 18:00–22:00");
    expect(conflictText({ userId: "j", starts: t("2027-03-05T18:00"), ends: t("2027-03-05T20:00"), title: "Stand-up Nitra" }, day)).toBe("Stand-up Nitra 18:00–20:00");
    expect(formatSpan(t("2027-03-04T10:00"), t("2027-03-06T12:00"), day)).toBe("4. 3. 2027 10:00–6. 3. 2027 12:00");
  });
});
