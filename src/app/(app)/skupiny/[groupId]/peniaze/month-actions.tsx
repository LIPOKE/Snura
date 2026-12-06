"use client";

import { useState, useTransition } from "react";
import { FormMessage, type FormState } from "@/components/ui";
import { closeMonth, createMissingMonthDocuments, reopenMonth } from "@/lib/actions/money";

export function MonthActions({ groupId, month, closed, openCount }: { groupId: string; month: string; closed: boolean; openCount: number }) {
  const [state, setState] = useState<FormState>();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<FormState>) => start(async () => setState(await fn()));
  return (
    <div className="flex flex-col gap-2">
      <FormMessage state={state} />
      {closed ? (
        <>
          <button type="button" className="btn-outline" disabled={pending} onClick={() => run(() => createMissingMonthDocuments(groupId, month))}>
            Vytvoriť chýbajúce dokumenty
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={pending}
            onClick={() => confirm("Znova otvoriť mesiac? Mesačné dokumenty sa zrušia a neodoslané e-maily k nim tiež.") && run(() => reopenMonth(groupId, month))}
          >
            Znova otvoriť mesiac
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            className="btn-primary"
            disabled={pending || openCount > 0}
            onClick={() => confirm("Uzavrieť mesiac? Vytvoria sa zmluvy a podklady k faktúram a pripravia e-maily.") && run(() => closeMonth(groupId, month))}
          >
            {pending ? "Uzatváram…" : "Uzavrieť mesiac"}
          </button>
          {openCount > 0 && (
            <p className="text-center text-xs text-muted">
              Najprv vyúčtuj všetky podujatia mesiaca (zostáva {openCount}).
            </p>
          )}
        </>
      )}
    </div>
  );
}
