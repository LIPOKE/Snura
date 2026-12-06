"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton, type FormState } from "@/components/ui";

export type EventDefaults = { title: string; type: string; date: string; start: string; end: string; city: string; note: string };

const TYPES = ["vystupenie", "stand-up", "divadlo", "podcast naživo", "talk show", "skúška", "natáčanie"];

export function EventForm({
  action,
  defaults,
  members,
  submitLabel,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  defaults: EventDefaults;
  members?: { id: string; name: string; roles: string; checked: boolean }[];
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="field">
        <label htmlFor="title" className="label">Názov</label>
        <input id="title" name="title" required className="input" defaultValue={defaults.title} placeholder="Stand-up večer" />
      </div>
      <div className="field">
        <label htmlFor="type" className="label">Typ</label>
        <input id="type" name="type" list="event-types" className="input" defaultValue={defaults.type} />
        <datalist id="event-types">{TYPES.map((t) => <option key={t} value={t} />)}</datalist>
      </div>
      <div className="field">
        <label htmlFor="date" className="label">Dátum</label>
        <input id="date" name="date" type="date" required className="input" defaultValue={defaults.date} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="field">
          <label htmlFor="start" className="label">Začiatok</label>
          <input id="start" name="start" type="time" required className="input" defaultValue={defaults.start} />
        </div>
        <div className="field">
          <label htmlFor="end" className="label">Koniec (nepovinné)</label>
          <input id="end" name="end" type="time" className="input" defaultValue={defaults.end} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="city" className="label">Mesto</label>
        <input id="city" name="city" className="input" defaultValue={defaults.city} placeholder="Košice" />
      </div>
      <div className="field">
        <label htmlFor="note" className="label">Poznámka</label>
        <textarea id="note" name="note" rows={3} className="input py-3" defaultValue={defaults.note} />
      </div>
      {members && (
        <fieldset className="card flex flex-col gap-1">
          <legend className="label mb-1 px-1">Kto má termín potvrdiť</legend>
          {members.map((m) => (
            <label key={m.id} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" name="participants" value={m.id} defaultChecked={m.checked} className="size-5 accent-ziarovka" />
              <span className="flex-1">{m.name}</span>
              <span className="text-xs text-muted">{m.roles}</span>
            </label>
          ))}
        </fieldset>
      )}
      <FormMessage state={state} />
      <SubmitButton className="btn-accent">{submitLabel}</SubmitButton>
    </form>
  );
}
