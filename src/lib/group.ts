import { cache } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { accessLevel } from "@/lib/roles";

/** Skupina + moje úlohy. RLS vráti skupinu len členovi, inak 404. */
export const getGroupContext = cache(async (groupId: string) => {
  const { supabase, user } = await requireUser();
  if (!/^[0-9a-f-]{36}$/.test(groupId)) notFound();
  const [{ data: group }, { data: membership }] = await Promise.all([
    supabase.from("groups").select("id, name").eq("id", groupId).maybeSingle(),
    supabase.from("group_members").select("roles").eq("group_id", groupId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (!group || !membership) notFound();
  const level = accessLevel(membership.roles);
  return { supabase, user, group, roles: membership.roles, level, isManager: level === 3 };
});

export async function getMembers(groupId: string) {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("group_members")
    .select("user_id, roles, profiles(full_name, email, phone)")
    .eq("group_id", groupId);
  return (data ?? []).sort((a, b) => (a.profiles?.full_name ?? "").localeCompare(b.profiles?.full_name ?? "", "sk"));
}
