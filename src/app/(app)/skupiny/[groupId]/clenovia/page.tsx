import Link from "next/link";
import { formatShortDate } from "@/lib/format";
import { getGroupContext, getMembers } from "@/lib/group";
import { rolesLabel } from "@/lib/roles";
import { InviteForm, RevokeButton } from "./forms";

export const metadata = { title: "Členovia" };

export default async function MembersPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const { supabase, user, isManager } = await getGroupContext(groupId);
  const members = await getMembers(groupId);
  const { data: invitations } = isManager
    ? await supabase
        .from("invitations")
        .select("id, email, full_name, roles, expires_at, created_at")
        .eq("group_id", groupId)
        .eq("status", "caka")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-2" aria-label="Členovia skupiny">
        {members.map((m) => {
          const inner = (
            <>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">
                  {m.profiles?.full_name || m.profiles?.email}
                  {m.user_id === user.id ? " (ty)" : ""}
                </span>
                {m.profiles?.phone && <span className="text-xs text-muted">{m.profiles.phone}</span>}
              </span>
              <span className="shrink-0 text-sm text-muted">{rolesLabel(m.roles)}</span>
            </>
          );
          return isManager ? (
            <Link key={m.user_id} href={`/skupiny/${groupId}/clenovia/${m.user_id}`} className="card flex items-center justify-between gap-3 p-3.5">
              {inner}
            </Link>
          ) : (
            <div key={m.user_id} className="card flex items-center justify-between gap-3 p-3.5">
              {inner}
            </div>
          );
        })}
      </section>

      {isManager && (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="h2 px-1">Pozvať člena</h2>
            <InviteForm groupId={groupId} />
          </section>

          {(invitations ?? []).length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="h2 px-1">Čakajúce pozvánky</h2>
              {invitations!.map((i) => (
                <div key={i.id} className="card flex items-center justify-between gap-3 p-3.5">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{i.full_name || i.email}</span>
                    <span className="text-xs text-muted">
                      {i.email} · {rolesLabel(i.roles)} · platí do {formatShortDate(i.expires_at)}
                    </span>
                  </span>
                  <RevokeButton groupId={groupId} invitationId={i.id} />
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}
