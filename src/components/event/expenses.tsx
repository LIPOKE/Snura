"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { FormMessage, SubmitButton, type FormState } from "@/components/ui";
import { addExpense, deleteExpense, setReimbursed } from "@/lib/actions/settlement";
import { EXPENSE_CATEGORY_LABEL } from "@/lib/labels";
import { formatCents } from "@/lib/format";

export type ExpenseRow = {
  id: string;
  item: string;
  category: keyof typeof EXPENSE_CATEGORY_LABEL;
  amount_cents: number;
  paid_by: string | null;
  paidByName: string;
  receiptUrl: string | null;
  reimbursed_at: string | null;
  canDelete: boolean;
};

export function ExpenseList({
  groupId,
  rows,
  isManager,
  locked,
}: {
  groupId: string;
  rows: ExpenseRow[];
  isManager: boolean;
  locked: boolean;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const run = (fn: () => Promise<FormState>) => start(async () => setError((await fn())?.error));
  if (rows.length === 0) return <p className="text-sm text-muted">Zatiaľ žiadne výdavky.</p>;
  return (
    <ul className="flex flex-col divide-y divide-[#EFEAE0]">
      {rows.map((e) => (
        <li key={e.id} className="flex flex-col gap-1.5 py-3" aria-label={`Výdavok ${e.item}`}>
          <div className="flex items-start justify-between gap-3">
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">{e.item}</span>
              <span className="text-xs text-muted">
                {EXPENSE_CATEGORY_LABEL[e.category]} · {e.paid_by ? `uhradil/-a ${e.paidByName}` : "z budgetu"}
              </span>
            </span>
            <span className="shrink-0 font-semibold">{formatCents(e.amount_cents)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {e.receiptUrl && (
              <a href={e.receiptUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-kobalt">
                Bloček
              </a>
            )}
            {e.paid_by &&
              (e.reimbursed_at ? (
                <span className="chip bg-kobalt-tint text-kobalt">Preplatené</span>
              ) : (
                <span className="chip border border-dashed border-[#B87414] bg-ziarovka-tint text-ziarovka-ink">Preplatiť mimo mesiaca</span>
              ))}
            {isManager && e.paid_by && (
              <button type="button" disabled={pending} className="btn-ghost min-h-9 text-sm" onClick={() => run(() => setReimbursed(groupId, e.id, !e.reimbursed_at))}>
                {e.reimbursed_at ? "Zrušiť preplatenie" : "Označiť ako preplatené"}
              </button>
            )}
            {e.canDelete && !locked && (
              <button
                type="button"
                disabled={pending}
                className="btn-ghost min-h-9 text-sm text-chyba"
                onClick={() => confirm("Zmazať výdavok?") && run(() => deleteExpense(groupId, e.id))}
              >
                Zmazať
              </button>
            )}
          </div>
        </li>
      ))}
      {error && <li role="alert" className="py-2 text-sm text-chyba">{error}</li>}
    </ul>
  );
}

export function ExpenseForm({
  groupId,
  eventId,
  payers,
}: {
  groupId: string;
  eventId: string | null;
  /** pre manažéra: komu sa má preplatiť (inak vždy „ja“) */
  payers?: { userId: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(async (s: FormState, f: FormData) => {
    const res = await addExpense(groupId, eventId, s, f);
    if (res?.ok) {
      formRef.current?.reset();
      setOpen(false);
    }
    return res;
  }, undefined);

  if (!open)
    return (
      <div className="flex flex-col gap-2">
        {state?.ok && <FormMessage state={state} />}
        <button type="button" className="btn-outline" onClick={() => setOpen(true)}>
          + Pridať výdavok s bločkom
        </button>
      </div>
    );
  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3 rounded-2xl bg-papier p-3.5">
      <div className="field">
        <label htmlFor="e-item" className="label">Za čo</label>
        <input id="e-item" name="item" required className="input" placeholder="Ubytovanie Žilina" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="field">
          <label htmlFor="e-amount" className="label">Suma (€)</label>
          <input id="e-amount" name="amount" required inputMode="decimal" className="input" placeholder="0,00" />
        </div>
        <div className="field">
          <label htmlFor="e-cat" className="label">Kategória</label>
          <select id="e-cat" name="category" className="input" defaultValue="ine">
            {Object.entries(EXPENSE_CATEGORY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>
      {payers && (
        <div className="field">
          <label htmlFor="e-paid" className="label">Uhradil/-a</label>
          <select id="e-paid" name="paid_by" className="input" defaultValue="self">
            <option value="self">Ja (preplatiť mne)</option>
            {payers.map((p) => <option key={p.userId} value={p.userId}>{p.name}</option>)}
            <option value="budget">Z budgetu skupiny</option>
          </select>
        </div>
      )}
      <div className="field">
        <label htmlFor="e-receipt" className="label">Bloček (fotka alebo PDF)</label>
        <input id="e-receipt" name="receipt" type="file" accept="image/*,application/pdf" className="text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border-0 file:bg-noc file:px-4 file:font-semibold file:text-papier" />
      </div>
      <FormMessage state={state?.error ? state : undefined} />
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" className="btn-outline" onClick={() => setOpen(false)}>Zrušiť</button>
        <SubmitButton pendingText="Nahrávam…">Pridať výdavok</SubmitButton>
      </div>
    </form>
  );
}
