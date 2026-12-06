"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/ui";
import { setNewPassword } from "../actions";

export function NewPasswordForm({ next, withName, fullName }: { next: string; withName: boolean; fullName: string }) {
  const [state, action] = useActionState(setNewPassword, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      {withName && (
        <div className="field">
          <label htmlFor="full_name" className="label">Meno a priezvisko</label>
          <input id="full_name" name="full_name" autoComplete="name" required className="input" defaultValue={fullName} />
        </div>
      )}
      <div className="field">
        <label htmlFor="password" className="label">Heslo (aspoň 8 znakov)</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" />
      </div>
      <div className="field">
        <label htmlFor="password2" className="label">Heslo znova</label>
        <input id="password2" name="password2" type="password" autoComplete="new-password" minLength={8} required className="input" />
      </div>
      <FormMessage state={state} />
      <SubmitButton>Uložiť heslo</SubmitButton>
    </form>
  );
}
