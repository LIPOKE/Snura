"use client";

import { useActionState, useState } from "react";
import { FormMessage, SubmitButton, type FormState } from "@/components/ui";
import { Segmented } from "@/components/segmented";
import { centsToInput } from "@/lib/money";
import { COOPERATION_LABEL, type Cooperation, type TicketSeller } from "@/lib/settlement";

export type FinanceDefaults = {
  cooperation: Cooperation | null;
  rent_or_fixed_cents: number;
  ticket_seller: TicketSeller;
  ticketing_shared: boolean;
  musician_fee_cents: number;
  guest_fee_cents: number;
  production_fee_cents: number;
  ads_cents: number;
};

function Money({ name, label, cents, hint }: { name: string; label: string; cents: number; hint?: string }) {
  return (
    <div className="field">
      <label htmlFor={`f-${name}`} className="label">{label}</label>
      <input id={`f-${name}`} name={name} inputMode="decimal" defaultValue={centsToInput(cents)} className="input" placeholder="0" />
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  );
}

export function FinanceForm({
  action,
  defaults,
  people,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  defaults: FinanceDefaults;
  people: { musician?: string; guest?: string; production?: string };
}) {
  const [state, formAction] = useActionState(action, undefined);
  const [coop, setCoop] = useState<Cooperation | null>(defaults.cooperation);
  const [seller, setSeller] = useState<TicketSeller>(defaults.ticket_seller);
  const pct = coop === "80_20" || coop === "70_30";
  return (
    <form action={formAction} className="card flex flex-col gap-4">
      <h3 className="h2">Spolupráca a honoráre</h3>
      <Segmented
        name="cooperation"
        legend="Spôsob spolupráce"
        value={coop}
        onChange={setCoop}
        options={(Object.keys(COOPERATION_LABEL) as Cooperation[]).map((c) => ({ value: c, label: COOPERATION_LABEL[c] }))}
      />
      {(coop === "najom" || coop === "fixna") && (
        <Money name="rent_or_fixed" label={coop === "najom" ? "Výška nájmu (€)" : "Fixná suma od partnera (€)"} cents={defaults.rent_or_fixed_cents} />
      )}
      <Segmented
        name="ticket_seller"
        legend="Predaj vstupeniek"
        value={seller}
        onChange={setSeller}
        options={[{ value: "my", label: "My" }, { value: "oni", label: "Spoluorganizátor" }]}
      />
      {seller === "my" && pct && (
        <label className="flex items-start gap-3 rounded-xl border-[1.5px] border-line-2 p-3.5 has-[:checked]:border-noc">
          <input type="checkbox" name="ticketing_shared" defaultChecked={defaults.ticketing_shared} className="mt-0.5 size-5 accent-noc" />
          <span className="flex flex-col gap-0.5">
            <span className="font-semibold">Ticketing je spoločný náklad s partnerom</span>
            <span className="text-sm text-muted">Odpočíta sa z príjmov ešte pred delením.</span>
          </span>
        </label>
      )}
      {seller === "oni" && <p className="rounded-xl bg-papier px-3.5 py-3 text-sm text-ink-2">Ticketing je náklad spoluorganizátora a do vyúčtovania nevstupuje.</p>}
      <div className="grid grid-cols-2 gap-3">
        <Money name="musician_fee" label="Hudobník (€)" cents={defaults.musician_fee_cents} hint={people.musician} />
        <Money name="guest_fee" label="Hosť (€)" cents={defaults.guest_fee_cents} hint={people.guest} />
        <Money name="production_fee" label="Produkcia (€)" cents={defaults.production_fee_cents} hint={people.production} />
        <Money name="ads" label="Reklama (€)" cents={defaults.ads_cents} hint="plagáty, siete, inzercia" />
      </div>
      <FormMessage state={state} />
      <SubmitButton>Uložiť financie</SubmitButton>
    </form>
  );
}
