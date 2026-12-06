"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/ui";
import { saveDefaultFees } from "@/lib/actions/settlement";
import { centsToInput } from "@/lib/money";

/** Predvolené honoráre – predvyplnia sa vo financiách nového podujatia. */
export function DefaultFeesForm({
  groupId,
  userId,
  defaults,
}: {
  groupId: string;
  userId: string;
  defaults: { production: number | null; musician: number | null; guest: number | null };
}) {
  const [state, action] = useActionState(saveDefaultFees.bind(null, groupId, userId), undefined);
  const fields = [
    ["fee_production", "Produkcia", defaults.production],
    ["fee_musician", "Hudobník", defaults.musician],
    ["fee_guest", "Hosť", defaults.guest],
  ] as const;
  return (
    <form action={action} className="card flex flex-col gap-3">
      <h3 className="h2">Predvolené honoráre</h3>
      <p className="text-xs text-muted">Predvyplnia sa, keď je člen pri podujatí v danej úlohe. Vidí ich len manažér a samotný člen.</p>
      <div className="grid grid-cols-3 gap-2">
        {fields.map(([name, label, v]) => (
          <div key={name} className="field">
            <label htmlFor={`f-${name}`} className="label">{label} (€)</label>
            <input id={`f-${name}`} name={name} inputMode="decimal" defaultValue={v ? centsToInput(v) : ""} className="input" />
          </div>
        ))}
      </div>
      <FormMessage state={state} />
      <SubmitButton>Uložiť honoráre</SubmitButton>
    </form>
  );
}
