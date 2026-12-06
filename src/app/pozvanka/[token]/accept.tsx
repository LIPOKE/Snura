"use client";

import { useState, useTransition } from "react";
import { acceptInvitation } from "@/lib/actions/groups";

export function AcceptButton({ token }: { token: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <div className="flex flex-col gap-2">
      <button type="button" className="btn-primary" disabled={pending} onClick={() => start(async () => setError((await acceptInvitation(token))?.error))}>
        {pending ? "Prijímam…" : "Prijať pozvánku"}
      </button>
      {error && <p role="alert" className="text-sm text-chyba">{error}</p>}
    </div>
  );
}
