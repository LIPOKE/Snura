"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { FormMessage, SubmitButton } from "@/components/ui";
import { Segmented } from "@/components/segmented";
import { addBudgetEntry, deleteBudgetEntry } from "@/lib/actions/money";

export function BudgetEntryForm({ groupId, today }: { groupId: string; today: string }) {
  const [type, setType] = useState("vydavok");
  const ref = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(async (s: Parameters<typeof addBudgetEntry>[1], f: FormData) => {
    const r = await addBudgetEntry(groupId, s, f);
    if (r?.ok) ref.current?.reset();
    return r;
  }, undefined);
  return (
    <form ref={ref} action={action} className="card flex flex-col gap-3" aria-label="Ručný zápis do budgetu">
      <h3 className="h2">Zapísať do budgetu</h3>
      <Segmented
        name="type"
        legend="Typ zápisu"
        value={type}
        onChange={setType}
        options={[{ value: "vydavok", label: "Výdavok" }, { value: "prenos", label: "Počiatočný stav" }]}
      />
      <div className="grid grid-cols-2 gap-3">
        <div className="field">
          <label htmlFor="b-amount" className="label">Suma (€)</label>
          <input id="b-amount" name="amount" inputMode="decimal" required className="input" placeholder={type === "prenos" ? "napr. 1 200 alebo -300" : "0,00"} />
        </div>
        <div className="field">
          <label htmlFor="b-date" className="label">Dátum</label>
          <input id="b-date" name="date" type="date" defaultValue={today} required className="input" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="b-desc" className="label">Popis</label>
        <input id="b-desc" name="description" className="input" placeholder={type === "prenos" ? "Počiatočný stav" : "Nová technika, web…"} />
      </div>
      <FormMessage state={state} />
      <SubmitButton>Zapísať</SubmitButton>
    </form>
  );
}

export function DeleteEntry({ groupId, id }: { groupId: string; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label="Zmazať zápis"
      className="btn-ghost min-h-9 px-2 text-sm text-chyba"
      onClick={() => confirm("Zmazať zápis z budgetu?") && start(async () => void (await deleteBudgetEntry(groupId, id)))}
    >
      ✕
    </button>
  );
}
