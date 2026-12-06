import { TZDate } from "@date-fns/tz";

/** Všetky časy sa zobrazujú a zadávajú v slovenskom čase. */
export const TZ = "Europe/Bratislava";

/** "2027-01-15T19:00" (datetime-local, slovenský čas) → ISO v UTC. */
export function localInputToIso(value: string): string {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) throw new Error(`Neplatný dátum: ${value}`);
  const [, y, mo, d, h, mi] = m.map(Number);
  return new Date(new TZDate(y, mo - 1, d, h, mi, 0, TZ).getTime()).toISOString();
}

/** ISO → hodnota pre <input type="datetime-local"> v slovenskom čase. */
export function isoToLocalInput(iso: string): string {
  const d = new TZDate(new Date(iso).getTime(), TZ);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Kľúč dňa "2027-01-15" v slovenskom čase. */
export function dayKey(iso: string | Date): string {
  const d = new TZDate(new Date(iso).getTime(), TZ);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export type MonthGrid = {
  year: number;
  month: number; // 1–12
  /** 42 dní (6 týždňov) od pondelka */
  days: { key: string; day: number; inMonth: boolean }[];
  /** rozsah na dopyty (UTC ISO) */
  from: string;
  to: string;
};

export function parseMonth(param: string | undefined, now = new Date()): { year: number; month: number } {
  const m = param?.match(/^(\d{4})-(\d{2})$/);
  if (m) {
    const month = Number(m[2]);
    if (month >= 1 && month <= 12) return { year: Number(m[1]), month };
  }
  const d = new TZDate(now.getTime(), TZ);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

export function monthGrid(year: number, month: number): MonthGrid {
  const first = new TZDate(year, month - 1, 1, 0, 0, 0, TZ);
  const offset = (first.getDay() + 6) % 7; // pondelok = 0
  const start = new TZDate(year, month - 1, 1 - offset, 0, 0, 0, TZ);
  const days: MonthGrid["days"] = [];
  for (let i = 0; i < 42; i++) {
    const d = new TZDate(year, month - 1, 1 - offset + i, 0, 0, 0, TZ);
    days.push({ key: dayKey(d), day: d.getDate(), inMonth: d.getMonth() === month - 1 });
  }
  const end = new TZDate(year, month - 1, 1 - offset + 42, 0, 0, 0, TZ);
  return { year, month, days, from: new Date(start.getTime()).toISOString(), to: new Date(end.getTime()).toISOString() };
}

export function shiftMonth(year: number, month: number, delta: number): string {
  const idx = year * 12 + (month - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

/** Časti dňa, ktoré interval pokrýva (pre zobrazenie viacdňových aktivít). */
export function dayKeysBetween(startIso: string, endIso: string): string[] {
  const keys: string[] = [];
  const s = new TZDate(new Date(startIso).getTime(), TZ);
  const endMs = new Date(endIso).getTime() - 1;
  let d = new TZDate(s.getFullYear(), s.getMonth(), s.getDate(), 0, 0, 0, TZ);
  for (let guard = 0; d.getTime() <= endMs && guard < 60; guard++) {
    keys.push(dayKey(d));
    d = new TZDate(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, TZ);
  }
  return keys.length ? keys : [dayKey(startIso)];
}
