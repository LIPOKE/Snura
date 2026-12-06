"use client";

import { useState, useTransition } from "react";
import { FormMessage, type FormState } from "@/components/ui";
import { createEventDocuments } from "@/lib/actions/money";

export function EventDocsButton({ groupId, eventId }: { groupId: string; eventId: string }) {
  const [state, setState] = useState<FormState>();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <FormMessage state={state} />
      <button type="button" className="btn-outline text-sm" disabled={pending} onClick={() => start(async () => setState(await createEventDocuments(groupId, eventId)))}>
        {pending ? "Vytváram…" : "Vytvoriť dokumenty hudobníkovi a hosťovi"}
      </button>
    </div>
  );
}
