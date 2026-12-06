"use client";

import { useActionState, useTransition } from "react";
import { FormMessage, SubmitButton } from "@/components/ui";
import { deleteActivity, saveActivity } from "@/lib/actions/activities";

export function ActivityForm({ id, defaults }: { id: string | null; defaults: { title: string; starts_at: string; ends_at: string; note: string } }) {
  const [state, action] = useActionState(saveActivity.bind(null, id), undefined);
  const [pending, start] = useTransition();
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="field">
        <label htmlFor="a-title" className="label">Čo</label>
        <input id="a-title" name="title" required className="input" defaultValue={defaults.title} placeholder="Skúška, rádio, dovolenka…" />
      </div>
      <div className="field">
        <label htmlFor="a-start" className="label">Od</label>
        <input id="a-start" name="starts_at" type="datetime-local" required className="input" defaultValue={defaults.starts_at} />
      </div>
      <div className="field">
        <label htmlFor="a-end" className="label">Do</label>
        <input id="a-end" name="ends_at" type="datetime-local" required className="input" defaultValue={defaults.ends_at} />
      </div>
      <div className="field">
        <label htmlFor="a-note" className="label">Poznámka</label>
        <textarea id="a-note" name="note" rows={2} className="input py-3" defaultValue={defaults.note} />
      </div>
      <p className="text-xs text-muted">Aktivitu vidíš len ty. Manažér vidí iba, že si v tom čase obsadený/-á.</p>
      <FormMessage state={state} />
      <SubmitButton>Uložiť</SubmitButton>
      {id && (
        <button
          type="button"
          className="btn-ghost text-chyba"
          disabled={pending}
          onClick={() => confirm("Zmazať aktivitu?") && start(async () => void (await deleteActivity(id)))}
        >
          Zmazať
        </button>
      )}
    </form>
  );
}
