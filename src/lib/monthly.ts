/** Mesačné vyúčtovanie a položky dokumentov (SPEC 6.4, 7). Čisté funkcie bez DB. */
import { dayKey } from "./time";

export type MonthEvent = {
  id: string;
  title: string;
  startsAt: string;
  city: string | null;
  venue: string | null;
  status: string;
  productionUserId: string | null;
  productionFeeCents: number;
};
export type MonthPayout = { eventId: string; userId: string; payoutCents: number };

/** Riadok tabuľky v zmluve: odmena je jedna suma (podiel + cestovné, prípadne honorár produkcie). */
export type DocItem = { eventId: string; date: string; title: string; place: string; amountCents: number };
export type Statement = { userId: string; items: DocItem[]; totalCents: number };

export function eventPlace(e: { venue: string | null; city: string | null }): string {
  return [e.venue, e.city].filter(Boolean).join(", ");
}

/** "2026-10" pre podujatie podľa slovenského času. */
export function eventMonthKey(startsAt: string): string {
  return dayKey(startsAt).slice(0, 7);
}

/**
 * Mesačné výkazy pre herca, manažéra a produkciu: len vyúčtované podujatia mesiaca.
 * Kto má pri podujatí výplatu aj honorár produkcie, má v riadku ich súčet.
 */
export function monthlyStatements(events: MonthEvent[], payouts: MonthPayout[]): Statement[] {
  const settled = events.filter((e) => e.status === "vyuctovane").sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const byUser = new Map<string, DocItem[]>();
  const add = (userId: string, e: MonthEvent, cents: number) => {
    if (cents <= 0) return;
    const list = byUser.get(userId) ?? [];
    const existing = list.find((i) => i.eventId === e.id);
    if (existing) existing.amountCents += cents;
    else list.push({ eventId: e.id, date: e.startsAt, title: e.title, place: eventPlace(e), amountCents: cents });
    byUser.set(userId, list);
  };
  for (const e of settled) {
    for (const p of payouts.filter((x) => x.eventId === e.id)) add(p.userId, e, p.payoutCents);
    if (e.productionUserId) add(e.productionUserId, e, e.productionFeeCents);
  }
  return [...byUser.entries()]
    .map(([userId, items]) => ({ userId, items, totalCents: items.reduce((s, i) => s + i.amountCents, 0) }))
    .sort((a, b) => a.userId.localeCompare(b.userId));
}

export type FeeRole = "hudobnik" | "host";

/** Hudobník a hosť: dokument k podujatiu, keď je potvrdená účasť a vyplnený honorár. */
export function eventFeeDocs(
  e: { musicianUserId: string | null; guestUserId: string | null; status: string },
  finance: { musicianFeeCents: number; guestFeeCents: number } | null,
  confirmedUserIds: string[],
): { userId: string; role: FeeRole; amountCents: number }[] {
  if (!finance || e.status === "zrusene" || e.status === "navrh") return [];
  const out: { userId: string; role: FeeRole; amountCents: number }[] = [];
  if (e.musicianUserId && finance.musicianFeeCents > 0 && confirmedUserIds.includes(e.musicianUserId))
    out.push({ userId: e.musicianUserId, role: "hudobnik", amountCents: finance.musicianFeeCents });
  if (e.guestUserId && finance.guestFeeCents > 0 && confirmedUserIds.includes(e.guestUserId))
    out.push({ userId: e.guestUserId, role: "host", amountCents: finance.guestFeeCents });
  return out;
}

/** Bezpečný názov súboru: bez diakritiky a medzier. */
export function slug(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "clen";
}

/** Upozornenie pred koncom mesiaca: od 25. dňa. */
export function isMonthEndSoon(now = new Date()): boolean {
  return Number(dayKey(now).slice(8, 10)) >= 25;
}
