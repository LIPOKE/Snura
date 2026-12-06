"use client";

import { useActionState, useState, useTransition } from "react";
import { FormMessage, SubmitButton } from "@/components/ui";
import { acceptInvitationById, createGroup } from "@/lib/actions/groups";

export function CreateGroupForm() {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(createGroup, undefined);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-outline">
        + Založiť skupinu
      </button>
    );
  return (
    <form action={action} className="card flex flex-col gap-3">
      <div className="field">
        <label htmlFor="group-name" className="label">Názov skupiny</label>
        <input id="group-name" name="name" required className="input" placeholder="Stand-up turné 2027" />
      </div>
      <p className="text-sm text-muted">Budeš v nej manažér a môžeš pozvať ďalších.</p>
      <FormMessage state={state} />
      <SubmitButton className="btn-accent" pendingText="Zakladám…">Založiť skupinu</SubmitButton>
    </form>
  );
}

export function PendingInvitation({ id, groupName, roles }: { id: string; groupName: string; roles: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <section className="card flex flex-col gap-3 border-ziarovka bg-ziarovka-tint" aria-label="Pozvánka">
      <p>
        Pozvánka do skupiny <strong>{groupName}</strong> ({roles})
      </p>
      <button
        type="button"
        className="btn-primary"
        disabled={pending}
        onClick={() => start(async () => setError((await acceptInvitationById(id))?.error))}
      >
        Prijať pozvánku
      </button>
      {error && <p role="alert" className="text-sm text-chyba">{error}</p>}
    </section>
  );
}
