"use client";

import { useActionState, useState, useTransition } from "react";
import { FormMessage, SubmitButton, type FormState } from "@/components/ui";
import { closeSettlement, reopenSettlement, saveSettlementIncome } from "@/lib/actions/settlement";
import { centsToInput, parseEuroToCents } from "@/lib/money";
import { formatCents } from "@/lib/format";
import { computeSettlement, COOPERATION_LABEL, type SettlementInput, type SettlementResult } from "@/lib/settlement";

type Props = {
  groupId: string;
  eventId: string;
  input: SettlementInput;
  names: Record<string, string>;
  ticketsSold: number | null;
  isManager: boolean;
  closed: boolean;
  closedResult: SettlementResult | null;
  canClose: boolean;
};

/** Príjmy + živý prepočet (rovnaký modul settlement.ts ako na serveri pri uzavretí). */
export function SettlementEditor(p: Props) {
  const [revenue, setRevenue] = useState(centsToInput(p.input.revenueCents));
  const [ticketing, setTicketing] = useState(centsToInput(p.input.ticketingCents));
  const [state, action] = useActionState<FormState, FormData>(saveSettlementIncome.bind(null, p.groupId, p.eventId), undefined);
  const [pending, start] = useTransition();
  const [closeState, setCloseState] = useState<FormState>();

  const live = computeSettlement({
    ...p.input,
    revenueCents: parseEuroToCents(revenue) ?? p.input.revenueCents,
    ticketingCents: parseEuroToCents(ticketing) ?? p.input.ticketingCents,
  });
  const r = p.closed && p.closedResult ? p.closedResult : live;
  const weSell = p.input.ticketSeller === "my";
  const dirty = !p.closed && (parseEuroToCents(revenue) !== p.input.revenueCents || parseEuroToCents(ticketing) !== p.input.ticketingCents);

  return (
    <div className="flex flex-col gap-4">
      <section className="card flex flex-col gap-4">
        <h2 className="h2">Príjmy</h2>
        {p.isManager && !p.closed ? (
          <form action={action} className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="field">
                <label htmlFor="s-sold" className="label">Predané vstupenky (ks)</label>
                <input id="s-sold" name="tickets_sold" inputMode="numeric" defaultValue={p.ticketsSold ?? ""} className="input" />
              </div>
              <div className="field">
                <label htmlFor="s-rev" className="label">Celkové príjmy (€)</label>
                <input id="s-rev" name="revenue" inputMode="decimal" value={revenue} onChange={(e) => setRevenue(e.target.value)} className="input" />
              </div>
            </div>
            {weSell ? (
              <div className="field">
                <label htmlFor="s-tick" className="label">Náklady na ticketing (€)</label>
                <input id="s-tick" name="ticketing" inputMode="decimal" value={ticketing} onChange={(e) => setTicketing(e.target.value)} className="input" />
              </div>
            ) : (
              <input type="hidden" name="ticketing" value={ticketing} />
            )}
            <FormMessage state={state} />
            <SubmitButton className={dirty ? "btn-accent" : "btn-outline"}>Uložiť príjmy</SubmitButton>
          </form>
        ) : (
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-muted">Predané vstupenky</dt><dd className="text-right font-medium">{p.ticketsSold ?? "—"}</dd>
            <dt className="text-muted">Celkové príjmy</dt><dd className="text-right font-medium">{formatCents(p.input.revenueCents)}</dd>
            {weSell && (<><dt className="text-muted">Ticketing</dt><dd className="text-right font-medium">{formatCents(p.input.ticketingCents)}</dd></>)}
          </dl>
        )}
        <p className="rounded-xl bg-papier px-3.5 py-3 text-sm text-ink-2">
          {COOPERATION_LABEL[p.input.cooperation]}
          {p.input.cooperation === "najom" && ` · nájom ${formatCents(p.input.rentOrFixedCents)}`}
          {p.input.cooperation === "fixna" && ` · ${formatCents(p.input.rentOrFixedCents)}`}
          {" · "}
          {weSell ? (r.ticketingSharedApplied ? "predávame my, ticketing spoločný" : "predávame my") : "predáva spoluorganizátor"}
        </p>
      </section>

      <aside aria-label="Prepočet" className="flex flex-col gap-3.5 rounded-[20px] bg-noc p-5 text-papier">
        <h2 className="font-display text-xl font-bold">Prepočet{p.closed ? " (uzavretý)" : ""}</h2>
        <dl className="flex flex-col gap-2 text-sm">
          <Line label="Celkové príjmy" value={r.baseCents + r.ticketingBeforeSplitCents} />
          {r.ticketingSharedApplied && <Line label="− Ticketing (spoločný, pred delením)" value={r.ticketingBeforeSplitCents} />}
          <Line label="Náš príjem po spolupráci" value={r.ourIncomeCents} strong />
          {r.ticketingCostCents > 0 && <Line label="− Ticketing" value={r.ticketingCostCents} />}
          <Line label="− Reklama" value={p.input.adsCents} />
          <Line label="− Hudobník" value={p.input.musicianFeeCents} />
          <Line label="− Hosť" value={p.input.guestFeeCents} />
          <Line label="− Produkcia" value={p.input.productionFeeCents} />
          <Line label="− Cestovné" value={r.travelTotalCents} />
          <Line label="− Ostatné výdavky" value={p.input.otherExpensesCents} />
        </dl>
        <div className="flex items-baseline justify-between border-t border-ink-2 pt-3.5">
          <span className="font-semibold">Zisk na rozdelenie</span>
          <span className="font-display text-3xl font-bold" data-testid="profit">{formatCents(r.profitCents)}</span>
        </div>
        <div className="flex flex-col gap-2.5 rounded-2xl bg-noc-2 p-4">
          <span className="text-xs font-semibold tracking-wider text-[#CFCAD8] uppercase">
            Výplata · podiel {r.splitCount ? `1/${r.splitCount}` : "—"} (nadol na 50 €) + vlastné cestovné
          </span>
          {r.payouts.length === 0 && <span className="text-sm text-[#CFCAD8]">Nikto z manažéra a hercov zatiaľ nepotvrdil účasť.</span>}
          {r.payouts.map((x) => (
            <div key={x.userId} className="flex items-center justify-between gap-3" data-testid={`payout-${x.userId}`}>
              <span>{p.names[x.userId] ?? "Člen"}</span>
              <span className="flex flex-col items-end">
                <span className="font-bold">{formatCents(x.payoutCents)}</span>
                <span className="text-[11px] text-[#A9A3B5]">
                  {formatCents(x.shareCents)} podiel{x.travelCents ? ` + ${formatCents(x.travelCents)} cestovné` : ""}
                </span>
              </span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-ziarovka px-4 py-3.5 text-noc">
          <span className="font-semibold">{r.remainderCents < 0 ? "Strata – z budgetu" : "Do budgetu"}</span>
          <span className="font-display text-2xl font-bold" data-testid="remainder">{formatCents(r.remainderCents)}</span>
        </div>
        <p className="text-xs leading-relaxed text-[#A9A3B5]">
          Výdavky uhradené členmi sa im preplácajú zvlášť, mimo mesačného vyúčtovania. V zmluve alebo faktúre je výplata jedna položka.
        </p>
      </aside>

      {p.isManager && (
        <div className="flex flex-col gap-2">
          {closeState && <FormMessage state={closeState} />}
          {p.closed ? (
            <button
              type="button"
              className="btn-outline"
              disabled={pending}
              onClick={() => confirm("Znova otvoriť vyúčtovanie? Zápis v budgete a výplaty sa zrušia.") && start(async () => setCloseState(await reopenSettlement(p.groupId, p.eventId)))}
            >
              Znova otvoriť vyúčtovanie
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              disabled={pending || dirty || !p.canClose}
              onClick={() => confirm("Uzavrieť vyúčtovanie? Údaje sa zamknú a zvyšok sa zapíše do budgetu.") && start(async () => setCloseState(await closeSettlement(p.groupId, p.eventId)))}
            >
              {pending ? "Uzatváram…" : "Uzavrieť vyúčtovanie"}
            </button>
          )}
          {!p.closed && dirty && <p className="text-center text-xs text-muted">Najprv ulož príjmy.</p>}
          {!p.closed && !p.canClose && <p className="text-center text-xs text-muted">Uzavrieť sa dá po odohraní podujatia a zadaní príjmov.</p>}
        </div>
      )}
    </div>
  );
}

function Line({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className={strong ? "font-semibold" : "text-[#CFCAD8]"}>{label}</dt>
      <dd className="font-semibold whitespace-nowrap">{formatCents(value)}</dd>
    </div>
  );
}
