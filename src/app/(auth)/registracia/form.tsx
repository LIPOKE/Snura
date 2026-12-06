"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/ui";
import { signUp } from "../actions";

export function SignUpForm({ next }: { next: string }) {
  const [state, action] = useActionState(signUp, undefined);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <div className="field">
        <label htmlFor="full_name" className="label">Meno a priezvisko</label>
        <input id="full_name" name="full_name" autoComplete="name" required className="input" defaultValue={state?.data?.full_name} />
      </div>
      <div className="field">
        <label htmlFor="email" className="label">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" defaultValue={state?.data?.email} />
      </div>
      <div className="field">
        <label htmlFor="password" className="label">Heslo (aspoň 8 znakov)</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" />
      </div>
      <label className="flex items-start gap-3 text-sm text-ink-2">
        <input type="checkbox" name="consent" required className="mt-0.5 size-5 accent-ziarovka" />
        <span>Súhlasím so spracovaním osobných údajov na účely fungovania aplikácie.</span>
      </label>
      <FormMessage state={state} />
      <SubmitButton pendingText="Registrujem…">Vytvoriť účet</SubmitButton>
    </form>
  );
}
