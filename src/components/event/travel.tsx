"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton, type FormState } from "@/components/ui";
import { saveTravel } from "@/lib/actions/settlement";
import { centsToInput } from "@/lib/money";
import { formatCents } from "@/lib/format";
import { travelCents } from "@/lib/settlement";

export type TravelRowData = {
  userId: string;
  name: string;
  km: number | null;
  consumption: number | null;
  fuelPriceCents: number | null;
  editable: boolean;
};

export function TravelRow({ groupId, eventId, row }: { groupId: string; eventId: string; row: TravelRowData }) {
  const [state, action] = useActionState<FormState, FormData>(saveTravel.bind(null, groupId, eventId, row.userId), undefined);
  const t =
    row.km && row.consumption != null && row.fuelPriceCents
      ? travelCents({ km: row.km, consumptionL100: row.consumption, fuelPriceCents: row.fuelPriceCents })
      : null;
  const summary = t ? (
    <span className="flex flex-col items-end">
      <span className="font-display text-lg font-bold">{formatCents(t.totalCents)}</span>
      <span className="text-xs text-muted">palivo {formatCents(t.fuelCents)} + amortizácia {formatCents(t.amortizationCents)}</span>
    </span>
  ) : (
    <span className="text-sm text-muted">bez cestovného</span>
  );

  if (!row.editable)
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#EFEAE0] bg-[#FAF8F3] p-3">
        <span className="flex flex-col">
          <span className="font-semibold">{row.name}</span>
          {row.km ? <span className="text-xs text-muted">{row.km} km · {String(row.consumption).replace(".", ",")} l · {centsToInput(row.fuelPriceCents)} €/l</span> : null}
        </span>
        {summary}
      </div>
    );

  return (
    <form action={action} className="flex flex-col gap-2.5 rounded-2xl border border-[#EFEAE0] bg-[#FAF8F3] p-3" aria-label={`Cestovné ${row.name}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold">{row.name}</span>
        {summary}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="field">
          <label htmlFor={`km-${row.userId}`} className="text-xs font-semibold text-muted">Km (tam aj späť)</label>
          <input id={`km-${row.userId}`} name="km" inputMode="numeric" defaultValue={row.km ?? ""} className="input px-2.5" />
        </div>
        <div className="field">
          <label htmlFor={`sp-${row.userId}`} className="text-xs font-semibold text-muted">Spotreba l/100</label>
          <input id={`sp-${row.userId}`} name="consumption" inputMode="decimal" defaultValue={row.consumption != null ? String(row.consumption).replace(".", ",") : ""} className="input px-2.5" />
        </div>
        <div className="field">
          <label htmlFor={`pa-${row.userId}`} className="text-xs font-semibold text-muted">Palivo €/l</label>
          <input id={`pa-${row.userId}`} name="fuel_price" inputMode="decimal" defaultValue={centsToInput(row.fuelPriceCents)} className="input px-2.5" />
        </div>
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn-outline min-h-11 text-sm">Uložiť cestovné</SubmitButton>
    </form>
  );
}
