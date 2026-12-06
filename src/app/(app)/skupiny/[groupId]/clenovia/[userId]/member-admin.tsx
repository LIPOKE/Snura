"use client";

import { useActionState, useTransition } from "react";
import { FormMessage, SubmitButton } from "@/components/ui";
import { removeMember, updateMemberRoles } from "@/lib/actions/groups";
import type { MemberRole } from "@/lib/roles";
import { RoleCheckboxes } from "../forms";

export function MemberAdmin({ groupId, userId, roles, isSelf }: { groupId: string; userId: string; roles: MemberRole[]; isSelf: boolean }) {
  const [state, action] = useActionState(updateMemberRoles.bind(null, groupId, userId), undefined);
  const [pending, start] = useTransition();
  return (
    <form action={action} className="card flex flex-col gap-4">
      <RoleCheckboxes selected={roles} />
      <FormMessage state={state} />
      <SubmitButton>Uložiť úlohy</SubmitButton>
      <button
        type="button"
        className="btn-ghost text-sm text-chyba"
        disabled={pending}
        onClick={() => {
          if (confirm(isSelf ? "Naozaj odísť zo skupiny?" : "Naozaj odobrať člena zo skupiny?")) start(async () => void (await removeMember(groupId, userId)));
        }}
      >
        {isSelf ? "Odísť zo skupiny" : "Odobrať zo skupiny"}
      </button>
    </form>
  );
}
