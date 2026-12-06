"use client";

import { useActionState, useRef } from "react";
import { FormMessage, SubmitButton } from "@/components/ui";
import { saveBilling, uploadTemplate } from "@/lib/actions/money";

export function TemplateUpload({ groupId }: { groupId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(async (s: Parameters<typeof uploadTemplate>[1], f: FormData) => {
    const r = await uploadTemplate(groupId, s, f);
    if (r?.ok) ref.current?.reset();
    return r;
  }, undefined);
  return (
    <form ref={ref} action={action} className="flex flex-col gap-3">
      <div className="field">
        <label htmlFor="t-file" className="label">Súbor predlohy (.docx)</label>
        <input
          id="t-file"
          name="template"
          type="file"
          required
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border-0 file:bg-noc file:px-4 file:font-semibold file:text-papier"
        />
      </div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Kontrolujem…">Nahrať novú verziu</SubmitButton>
    </form>
  );
}

type Billing = { billing_name: string; billing_address: string; billing_ico: string; billing_dic: string; billing_signatory: string };

export function BillingForm({ groupId, defaults, groupName }: { groupId: string; defaults: Billing; groupName: string }) {
  const [state, action] = useActionState(saveBilling.bind(null, groupId), undefined);
  const field = (name: keyof Billing, label: string, placeholder = "") => (
    <div className="field">
      <label htmlFor={`g-${name}`} className="label">{label}</label>
      <input id={`g-${name}`} name={name} defaultValue={defaults[name]} placeholder={placeholder} className="input" />
    </div>
  );
  return (
    <form action={action} className="card flex flex-col gap-3" aria-label="Objednávateľ">
      <h3 className="h2">Objednávateľ</h3>
      <p className="text-xs text-muted">Kto uzatvára zmluvy a komu členovia fakturujú. Bez vyplnenia sa použije názov skupiny.</p>
      {field("billing_name", "Názov / obchodné meno", groupName)}
      {field("billing_address", "Sídlo")}
      <div className="grid grid-cols-2 gap-3">
        {field("billing_ico", "IČO")}
        {field("billing_dic", "DIČ")}
      </div>
      {field("billing_signatory", "Za objednávateľa podpisuje", "meno a funkcia")}
      <FormMessage state={state} />
      <SubmitButton>Uložiť</SubmitButton>
    </form>
  );
}
