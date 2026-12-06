"use client";

import { useActionState, useState } from "react";
import { FormMessage, SubmitButton, type FormState } from "@/components/ui";
import { Segmented } from "@/components/segmented";
import { CONTRACT_LABEL } from "@/lib/labels";

type Member = { userId: string; name: string };
export type DetailsDefaults = {
  venue: string; partner: string; contact: string;
  contract_status: "nepodpisana" | "odoslana" | "podpisana";
  tech: boolean | null; sound: boolean | null;
  musician_user_id: string | null; musician_name: string;
  guest_user_id: string | null; guest_name: string;
  production_user_id: string | null;
};

function PersonPicker({ name, label, members, userId, freeName }: { name: string; label: string; members: Member[]; userId: string | null; freeName: string }) {
  const [sel, setSel] = useState(userId ?? (freeName ? "__name" : ""));
  return (
    <div className="flex flex-col gap-2">
      <div className="field">
        <label htmlFor={`d-${name}`} className="label">{label}</label>
        <select id={`d-${name}`} name={name} value={sel} onChange={(e) => setSel(e.target.value)} className="input">
          <option value="">— nie je —</option>
          {members.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
          {freeName && <option value="__name">{freeName} (mimo skupiny)</option>}
        </select>
      </div>
      {sel === "__name" && (
        <input name={`${name}_name`} aria-label={`${label} – meno`} defaultValue={freeName} placeholder="meno / kapela" className="input" />
      )}
    </div>
  );
}

export function EventDetailsForm({
  action,
  defaults,
  members,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  defaults: DetailsDefaults;
  members: Member[];
}) {
  const [state, formAction] = useActionState(action, undefined);
  const yn = (v: boolean | null) => (v == null ? null : v ? "ano" : "nie");
  return (
    <form action={formAction} className="card flex flex-col gap-4">
      <h3 className="h2">Detaily podujatia</h3>
      <div className="field">
        <label htmlFor="d-venue" className="label">Miesto (sála, klub)</label>
        <input id="d-venue" name="venue" defaultValue={defaults.venue} className="input" placeholder="Malá scéna" />
      </div>
      <div className="field">
        <label htmlFor="d-partner" className="label">Partner</label>
        <input id="d-partner" name="partner" defaultValue={defaults.partner} className="input" placeholder="klub, divadlo, organizátor" />
      </div>
      <div className="field">
        <label htmlFor="d-contact" className="label">Kontakt</label>
        <input id="d-contact" name="contact" defaultValue={defaults.contact} className="input" placeholder="meno, telefón, e-mail" />
      </div>
      <div className="field">
        <label htmlFor="d-contract" className="label">Zmluva s partnerom</label>
        <select id="d-contract" name="contract_status" defaultValue={defaults.contract_status} className="input">
          {Object.entries(CONTRACT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <span className="text-xs text-muted">Podpísaná zmluva pri potvrdenom termíne → stav „Zazmluvnené“.</span>
      </div>
      <Segmented name="tech" legend="Technické požiadavky" value={yn(defaults.tech)} options={[{ value: "ano", label: "Splnené" }, { value: "nie", label: "Nesplnené" }]} />
      <Segmented name="sound" legend="Externé nazvučenie" value={yn(defaults.sound)} options={[{ value: "ano", label: "Áno" }, { value: "nie", label: "Nie" }]} />
      <div className="border-t border-line pt-4">
        <h4 className="mb-3 font-semibold">Účinkujúci a produkcia</h4>
        <div className="flex flex-col gap-3">
          <PersonPicker name="musician" label="Hudobník" members={members} userId={defaults.musician_user_id} freeName={defaults.musician_name} />
          <PersonPicker name="guest" label="Hosť" members={members} userId={defaults.guest_user_id} freeName={defaults.guest_name} />
          <div className="field">
            <label htmlFor="d-production" className="label">Produkcia</label>
            <select id="d-production" name="production" defaultValue={defaults.production_user_id ?? ""} className="input">
              <option value="">— nie je —</option>
              {members.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
            </select>
          </div>
        </div>
      </div>
      <FormMessage state={state} />
      <SubmitButton>Uložiť detaily</SubmitButton>
    </form>
  );
}
