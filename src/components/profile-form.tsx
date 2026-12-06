"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/ui";
import { saveProfile } from "@/lib/actions/profile";
import type { Database } from "@/lib/database.types";

type Priv = Database["public"]["Tables"]["profiles_private"]["Row"];

function F({
  name,
  label,
  value,
  type = "text",
  ...rest
}: { name: string; label: string; value?: string | number | null } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value">) {
  return (
    <div className="field">
      <label htmlFor={`p-${name}`} className="label">{label}</label>
      <input id={`p-${name}`} name={name} type={type} defaultValue={value ?? ""} className="input" {...rest} />
    </div>
  );
}

export function ProfileForm({
  userId,
  profile,
  priv,
}: {
  userId: string;
  profile: { full_name: string; phone: string | null };
  priv: Priv | null;
}) {
  const [state, action] = useActionState(saveProfile.bind(null, userId), undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <section className="card flex flex-col gap-4">
        <h3 className="font-semibold">Kontakt <span className="text-xs font-normal text-muted">· vidia spoluhráči</span></h3>
        <F name="full_name" label="Meno a priezvisko" value={profile.full_name} required autoComplete="name" />
        <F name="phone" label="Telefón" value={profile.phone} type="tel" autoComplete="tel" />
      </section>

      <section className="card flex flex-col gap-4">
        <h3 className="font-semibold">Osobné údaje <span className="text-xs font-normal text-muted">· vidí len manažér a správca</span></h3>
        <F name="birth_date" label="Dátum narodenia" value={priv?.birth_date} type="date" />
        <F name="address" label="Adresa trvalého pobytu" value={priv?.address} autoComplete="street-address" />
        <F name="iban" label="IBAN" value={priv?.iban} autoComplete="off" inputMode="text" />
        <fieldset className="flex flex-col gap-1">
          <legend className="label mb-1">Vysporiadanie</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["zmluva", "faktura"] as const).map((v) => (
              <label key={v} className="flex min-h-11 items-center gap-2 rounded-xl border-[1.5px] border-line-2 bg-white px-3 has-[:checked]:border-noc has-[:checked]:bg-papier-2">
                <input type="radio" name="settlement_type" value={v} defaultChecked={(priv?.settlement_type ?? "zmluva") === v} className="accent-ziarovka" />
                <span className="text-sm">{v === "zmluva" ? "Zmluva" : "Faktúra"}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <F name="business_name" label="Obchodné meno (pri faktúre)" value={priv?.business_name} />
        <div className="grid grid-cols-2 gap-3">
          <F name="ico" label="IČO" value={priv?.ico} inputMode="numeric" />
          <F name="dic" label="DIČ" value={priv?.dic} inputMode="numeric" />
        </div>
      </section>

      <section className="card flex flex-col gap-4">
        <h3 className="font-semibold">Auto <span className="text-xs font-normal text-muted">· na cestovné</span></h3>
        <div className="grid grid-cols-2 gap-3">
          <F name="vehicle_consumption_l100" label="Spotreba (l/100 km)" value={priv?.vehicle_consumption_l100?.toString().replace(".", ",")} inputMode="decimal" />
          <F name="license_plate" label="ŠPZ" value={priv?.license_plate} />
        </div>
      </section>

      <FormMessage state={state} />
      <SubmitButton>Uložiť profil</SubmitButton>
    </form>
  );
}
