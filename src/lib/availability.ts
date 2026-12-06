import { localInputToIso } from "./time";

export type BusyInterval = { userId: string; starts: string; ends: string };
export type DayAvailability = { free: string[]; busy: string[] };

/** "19:00" → minúty; null pri neplatnom vstupe. */
export function parseHm(value: string | undefined | null): number | null {
  const m = value?.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  return h < 24 && mi < 60 ? h * 60 + mi : null;
}

/** Okno dňa v UTC. Ak koniec ≤ začiatok, okno pokračuje do nasledujúceho dňa. */
export function dayWindow(day: string, from: string, to: string): { start: number; end: number } {
  const start = new Date(localInputToIso(`${day}T${from}`)).getTime();
  let end = new Date(localInputToIso(`${day}T${to}`)).getTime();
  if (end <= start) end += 86_400_000;
  return { start, end };
}

/** Kto je v okne daného dňa voľný (nemá žiadny prekryv s obsadenosťou). */
export function availability(
  days: string[],
  memberIds: string[],
  busy: BusyInterval[],
  from: string,
  to: string,
): Map<string, DayAvailability> {
  const parsed = busy.map((b) => ({ userId: b.userId, s: new Date(b.starts).getTime(), e: new Date(b.ends).getTime() }));
  const out = new Map<string, DayAvailability>();
  for (const day of days) {
    const w = dayWindow(day, from, to);
    const busyIds = new Set(parsed.filter((b) => b.s < w.end && b.e > w.start).map((b) => b.userId));
    out.set(day, {
      free: memberIds.filter((id) => !busyIds.has(id)),
      busy: memberIds.filter((id) => busyIds.has(id)),
    });
  }
  return out;
}
