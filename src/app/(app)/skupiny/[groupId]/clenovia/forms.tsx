"use client";

import { useActionState, useState, useTransition } from "react";
import { FormMessage, SubmitButton } from "@/components/ui";
import { inviteMember, revokeInvitation, type InviteState } from "@/lib/actions/groups";
import { ROLES, ROLE_LABEL, type MemberRole } from "@/lib/roles";

export function RoleCheckboxes({ selected = [] as MemberRole[] }: { selected?: MemberRole[] }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="label mb-1">Úlohy v skupine</legend>
      <div className="flex flex-wrap gap-2">
        {ROLES.map((r) => (
          <label key={r} className="flex min-h-11 items-center gap-2 rounded-xl border-[1.5px] border-line-2 bg-white px-3 has-[:checked]:border-noc has-[:checked]:bg-papier-2">
            <input type="checkbox" name="roles" value={r} defaultChecked={selected.includes(r)} className="size-4 accent-ziarovka" />
            <span className="text-sm">{ROLE_LABEL[r]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function InviteForm({ groupId }: { groupId: string }) {
  const [state, action] = useActionState<InviteState, FormData>(inviteMember.bind(null, groupId), undefined);
  const [copied, setCopied] = useState(false);
  return (
    <form action={action} className="card flex flex-col gap-4" key={state?.link}>
      <div className="field">
        <label htmlFor="inv-email" className="label">E-mail</label>
        <input id="inv-email" name="email" type="email" required className="input" autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor="inv-name" className="label">Meno (nepovinné – založí profil)</label>
        <input id="inv-name" name="full_name" className="input" autoComplete="off" />
      </div>
      <RoleCheckboxes selected={["herec"]} />
      <FormMessage state={state} />
      {state?.link && (
        <div className="flex flex-col gap-2">
          <input readOnly value={state.link} aria-label="Odkaz na pozvánku" className="input text-sm" data-testid="invite-link" onFocus={(e) => e.currentTarget.select()} />
          <button
            type="button"
            className="btn-outline"
            onClick={async () => {
              await navigator.clipboard?.writeText(state.link!);
              setCopied(true);
            }}
          >
            {copied ? "Skopírované" : "Kopírovať odkaz"}
          </button>
          <p className="text-xs text-muted">Odkaz platí 7 dní a funguje len pre zadaný e-mail.</p>
        </div>
      )}
      <SubmitButton className="btn-accent" pendingText="Posielam…">Poslať pozvánku</SubmitButton>
    </form>
  );
}

export function RevokeButton({ groupId, invitationId }: { groupId: string; invitationId: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn-ghost shrink-0 text-sm" disabled={pending} onClick={() => start(async () => void (await revokeInvitation(groupId, invitationId)))}>
      Zrušiť
    </button>
  );
}
