/** Budget skupiny (SPEC 8): ročný prehľad s prenosom z minulých rokov. */
export type LedgerType = "zvysok" | "zrusene" | "prenos" | "vydavok";
export type LedgerRow = { id: string; entry_date: string; type: LedgerType; amount_cents: number; description: string | null; event_id: string | null };

export const LEDGER_LABEL: Record<LedgerType, string> = {
  zvysok: "Zvyšky po rozdelení",
  zrusene: "Náklady zrušených podujatí",
  prenos: "Počiatočný stav / prenos",
  vydavok: "Výdavky z budgetu",
};

export function budgetYear(rows: LedgerRow[], year: number) {
  const start = `${year}-01-01`;
  const end = `${year + 1}-01-01`;
  const carryOver = rows.filter((r) => r.entry_date < start).reduce((s, r) => s + r.amount_cents, 0);
  // nulové pohyby (napr. zvyšok 0 € po rozdelení) sa nezobrazujú
  const inYear = rows.filter((r) => r.entry_date >= start && r.entry_date < end && r.amount_cents !== 0).sort((a, b) => b.entry_date.localeCompare(a.entry_date));
  const byType = { zvysok: 0, zrusene: 0, prenos: 0, vydavok: 0 } as Record<LedgerType, number>;
  for (const r of inYear) byType[r.type] += r.amount_cents;
  const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, netCents: 0, balanceCents: 0 }));
  for (const r of inYear) months[Number(r.entry_date.slice(5, 7)) - 1].netCents += r.amount_cents;
  let running = carryOver;
  for (const m of months) {
    running += m.netCents;
    m.balanceCents = running;
  }
  return { carryOver, byType, balance: running, months, entries: inYear };
}
