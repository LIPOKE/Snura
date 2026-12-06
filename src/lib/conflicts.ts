import { formatShortDate, formatTime } from "./format";
import { dayKey } from "./time";

/** Obsadenosť člena. title = null → ukazuje sa len čas („má obsadené“), bez detailov cudzej aktivity. */
export type Busy = { userId: string; starts: string; ends: string; title: string | null; eventId?: string };

const ms = (iso: string) => new Date(iso).getTime();

/** Prekrývajú sa intervaly [aS, aE) a [bS, bE)? Dotyk (koniec = začiatok) nie je kolízia. */
export function overlaps(aS: string, aE: string, bS: string, bE: string): boolean {
  return ms(aS) < ms(bE) && ms(bS) < ms(aE);
}

/** Koniec podujatia bez zadaného konca = začiatok + 2 hodiny (rovnako ako v DB). */
export function eventEnd(starts: string, ends: string | null): string {
  return ends ?? new Date(ms(starts) + 2 * 3_600_000).toISOString();
}

/** Kolízie s intervalom, zoskupené podľa člena; vlastné podujatie (excludeEventId) sa ignoruje. */
export function findConflicts(starts: string, ends: string, busy: Busy[], excludeEventId?: string): Map<string, Busy[]> {
  const out = new Map<string, Busy[]>();
  for (const b of busy) {
    if (excludeEventId && b.eventId === excludeEventId) continue;
    if (!overlaps(starts, ends, b.starts, b.ends)) continue;
    const list = out.get(b.userId) ?? [];
    if (!list.some((x) => x.starts === b.starts && x.ends === b.ends && x.title === b.title)) list.push(b);
    out.set(b.userId, list);
  }
  for (const list of out.values()) list.sort((a, b) => ms(a.starts) - ms(b.starts));
  return out;
}

/** „18:00–22:00“; ak čas nepadne na deň referencie, pridá dátum. */
export function formatSpan(starts: string, ends: string, refDay: string): string {
  const s = dayKey(starts) === refDay ? formatTime(starts) : `${formatShortDate(starts)} ${formatTime(starts)}`;
  const e = dayKey(ends) === dayKey(starts) ? formatTime(ends) : `${formatShortDate(ends)} ${formatTime(ends)}`;
  return `${s}–${e}`;
}

/** „má obsadené 18:00–22:00“ alebo „Stand-up Nitra 18:00–22:00“ (len keď názov smie vidieť). */
export function conflictText(b: Busy, refDay: string): string {
  return `${b.title ?? "má obsadené"} ${formatSpan(b.starts, b.ends, refDay)}`;
}
