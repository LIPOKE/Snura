import Link from "next/link";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";
import { budgetYear, LEDGER_LABEL, type LedgerRow, type LedgerType } from "@/lib/budget";
import { formatCents, formatShortDate } from "@/lib/format";
import { getGroupContext } from "@/lib/group";
import { dayKey } from "@/lib/time";
import { BudgetEntryForm, DeleteEntry } from "./forms";

export const metadata = { title: "Budget" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Máj", "Jún", "Júl", "Aug", "Sep", "Okt", "Nov", "Dec"];

export default async function BudgetPage({ params, searchParams }: { params: Promise<{ groupId: string }>; searchParams: Promise<{ r?: string }> }) {
  const { groupId } = await params;
  const { r } = await searchParams;
  const { supabase, isManager } = await getGroupContext(groupId);
  const today = dayKey(new Date());
  const year = r && /^\d{4}$/.test(r) ? Number(r) : Number(today.slice(0, 4));

  const { data } = await supabase
    .from("budget_ledger")
    .select("id, entry_date, type, amount_cents, description, event_id")
    .eq("group_id", groupId)
    .lt("entry_date", `${year + 1}-01-01`)
    .order("entry_date");
  const b = budgetYear((data ?? []) as LedgerRow[], year);
  const sign = (c: number) => (c < 0 ? "text-chyba" : "");
  const maxAbs = Math.max(1, ...b.months.map((m) => Math.abs(m.netCents)));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link href={`?r=${year - 1}`} aria-label="Predchádzajúci rok" className="btn-outline size-11 min-h-0 px-0"><IconChevronLeft /></Link>
        <h2 className="font-display text-[22px] font-bold">Budget {year}</h2>
        <Link href={`?r=${year + 1}`} aria-label="Nasledujúci rok" className="btn-outline size-11 min-h-0 px-0"><IconChevronRight /></Link>
      </div>

      <section className="flex flex-col gap-3 rounded-[20px] bg-noc p-5 text-papier" aria-label="Stav budgetu">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-semibold">Aktuálny stav</span>
          <span className={`font-display text-3xl font-bold ${b.balance < 0 ? "text-[#FFA8A8]" : ""}`} data-testid="budget-balance">{formatCents(b.balance)}</span>
        </div>
        <dl className="flex flex-col gap-1.5 text-sm">
          <div className="flex justify-between"><dt className="text-[#CFCAD8]">Prenos z minulých rokov</dt><dd data-testid="budget-carry">{formatCents(b.carryOver)}</dd></div>
          {(Object.keys(LEDGER_LABEL) as LedgerType[]).map((t) => (
            <div key={t} className="flex justify-between"><dt className="text-[#CFCAD8]">{LEDGER_LABEL[t]}</dt><dd data-testid={`budget-${t}`}>{formatCents(b.byType[t])}</dd></div>
          ))}
        </dl>
      </section>

      <section className="card flex flex-col gap-2" aria-label="Vývoj po mesiacoch">
        <h3 className="h2">Po mesiacoch</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted"><th className="py-1 font-semibold">Mesiac</th><th className="font-semibold">Pohyb</th><th className="text-right font-semibold">Stav</th></tr>
          </thead>
          <tbody>
            {b.months.map((m) => (
              <tr key={m.month} className="border-t border-[#EFEAE0]">
                <td className="py-1.5 pr-2">{MONTHS[m.month - 1]}</td>
                <td className="w-1/2 pr-2">
                  <span className="flex items-center gap-2">
                    <span
                      className={`h-2 rounded-full ${m.netCents < 0 ? "bg-chyba" : "bg-kobalt"}`}
                      style={{ width: `${Math.round((Math.abs(m.netCents) / maxAbs) * 60)}%`, minWidth: m.netCents ? 4 : 0 }}
                    />
                    <span className={`text-xs ${sign(m.netCents)}`}>{m.netCents ? formatCents(m.netCents) : "—"}</span>
                  </span>
                </td>
                <td className={`text-right ${sign(m.balanceCents)}`}>{formatCents(m.balanceCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {isManager && <BudgetEntryForm groupId={groupId} today={today} />}

      <section className="flex flex-col gap-2" aria-label="Pohyby">
        <h3 className="h2 px-1">Pohyby</h3>
        {b.entries.length === 0 && <p className="px-1 text-sm text-muted">V tomto roku zatiaľ žiadne pohyby.</p>}
        <ul className="flex flex-col divide-y divide-[#EFEAE0] rounded-2xl bg-white px-3.5">
          {b.entries.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 py-3" aria-label={`Pohyb ${e.description ?? LEDGER_LABEL[e.type]}`}>
              <span className="flex min-w-0 flex-col">
                <span className="truncate">{e.description ?? LEDGER_LABEL[e.type]}</span>
                <span className="text-xs text-muted">{formatShortDate(`${e.entry_date}T12:00:00Z`)} · {LEDGER_LABEL[e.type]}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <strong className={sign(e.amount_cents)}>{formatCents(e.amount_cents)}</strong>
                {isManager && (e.type === "vydavok" || e.type === "prenos") && <DeleteEntry groupId={groupId} id={e.id} />}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
