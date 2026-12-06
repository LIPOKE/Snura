"use client";

import { useState, useTransition } from "react";
import { cancelEvent } from "@/lib/actions/events";

export function CancelEventButton({ groupId, eventId }: { groupId: string; eventId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <>
      <button
        type="button"
        className="btn-outline text-chyba"
        disabled={pending}
        onClick={() => {
          if (confirm("Naozaj zrušiť podujatie? Účastníci uvidia, že je zrušené.")) {
            start(async () => setError((await cancelEvent(groupId, eventId))?.error));
          }
        }}
      >
        Zrušiť podujatie
      </button>
      {error && <p role="alert" className="col-span-2 text-sm text-chyba">{error}</p>}
    </>
  );
}
