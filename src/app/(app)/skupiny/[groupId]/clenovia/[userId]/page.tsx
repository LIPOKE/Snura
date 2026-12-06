import { notFound } from "next/navigation";
import { ProfileForm } from "@/components/profile-form";
import { getGroupContext } from "@/lib/group";
import { MemberAdmin } from "./member-admin";

export const metadata = { title: "Člen" };

/** Detail člena pre manažéra: úlohy a osobné údaje (čítanie sa auditne zapisuje). */
export default async function MemberPage({ params }: { params: Promise<{ groupId: string; userId: string }> }) {
  const { groupId, userId } = await params;
  const { supabase, user, isManager } = await getGroupContext(groupId);
  if (!isManager) notFound();

  const [{ data: member }, { data: profile }, { data: priv }] = await Promise.all([
    supabase.from("group_members").select("roles").eq("group_id", groupId).eq("user_id", userId).maybeSingle(),
    supabase.from("profiles").select("full_name, phone, email").eq("id", userId).maybeSingle(),
    supabase.rpc("get_member_private", { p_user: userId, p_group: groupId }),
  ]);
  if (!member || !profile) notFound();

  return (
    <div className="flex flex-col gap-5">
      <div className="px-1">
        <h2 className="h2">{profile.full_name || profile.email}</h2>
        <p className="text-sm text-muted">{profile.email}</p>
      </div>
      <MemberAdmin groupId={groupId} userId={userId} roles={member.roles} isSelf={userId === user.id} />
      <section className="flex flex-col gap-3">
        <h2 className="h2 px-1">Údaje člena</h2>
        <p className="px-1 text-xs text-muted">Prístup k osobným údajom sa zaznamenáva (GDPR).</p>
        <ProfileForm userId={userId} profile={{ full_name: profile.full_name, phone: profile.phone }} priv={priv?.[0] ?? null} />
      </section>
    </div>
  );
}
