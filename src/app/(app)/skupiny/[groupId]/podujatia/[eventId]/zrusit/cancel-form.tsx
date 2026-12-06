"use client";

import { useActionState, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/ui";
import { cancelEventWithCosts } from "@/lib/actions/money";
import { formatCents } from "@/lib/format";

type Expense = { id: string; label: string; amount: string; cents: number; paidBy: string };

export function CancelForm({ groupId, eventId, expenses }: { groupId: string; eventId: string; expenses: Expense[] }) {
  const [state, action] = useActionState(cancelEventWithCosts.bind(null, groupId, eventId), undefined);
  const [checked, setChecked] = useState(() => new Set(expenses.map((e) => e.id)));
  const sum = expenses.filter((e) => checked.has(e.id)).reduce((s, e) => s + e.cents, 0);
  return (
    <form action={action} className="card flex flex-col gap-3" onSubmit={(ev) => { if (!confirm("Naozaj zrušiť podujatie? Účastníci uvidia, že je zrušené.")) ev.preventDefault(); }}>
      {expenses.length === 0 ? (
        <p className="text-sm text-muted">K podujatiu nie sú zapísané žiadne výdavky. Budget sa nezmení.</p>
      ) : (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm">Ktoré výdavky už vznikli? Zapíšu sa do budgetu ako mínus.</legend>
          {expenses.map((e) => (
            <label key={e.id} className="flex items-start gap-3 rounded-xl border-[1.5px] border-line-2 p-3 has-[:checked]:border-noc">
              <input
                type="checkbox"
                name="expense"
                value={e.id}
                checked={checked.has(e.id)}
                onChange={(ev) => {
                  const next = new Set(checked);
                  if (ev.target.checked) next.add(e.id);
                  else next.delete(e.id);
                  setChecked(next);
                }}
                className="mt-0.5 size-5 accent-noc"
              />
              <span className="flex flex-1 flex-col">
                <span className="flex justify-between gap-2"><span className="font-medium">{e.label}</span><strong>{e.amount}</strong></span>
                <span className="text-xs text-muted">{e.paidBy}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <p className="flex justify-between rounded-xl bg-papier px-3.5 py-3 text-sm">
        <span>Do budgetu</span>
        <strong data-testid="cancel-sum">{formatCents(-sum)}</strong>
      </p>
      <FormMessage state={state} />
      <SubmitButton className="btn-primary bg-chyba">Zrušiť podujatie</SubmitButton>
    </form>
  );
}
