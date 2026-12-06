"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/ui";
import { requestPasswordReset } from "../actions";

export default function Page() {
  const [state, action] = useActionState(requestPasswordReset, undefined);
  return (
    <>
      <h1 className="h1">Zabudnuté heslo</h1>
      <form action={action} className="flex flex-col gap-4">
        <div className="field">
          <label htmlFor="email" className="label">E-mail</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input" />
        </div>
        <FormMessage state={state} />
        <SubmitButton pendingText="Posielam…">Poslať odkaz</SubmitButton>
      </form>
      <Link href="/prihlasenie" className="text-sm text-kobalt">Späť na prihlásenie</Link>
    </>
  );
}
