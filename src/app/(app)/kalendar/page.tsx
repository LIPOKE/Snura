import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";

export default async function KalendarRedirect() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("group_members").select("group_id").eq("user_id", user.id);
  const ids = (data ?? []).map((g) => g.group_id);
  const last = (await cookies()).get("snura_group")?.value;
  if (last && ids.includes(last)) redirect(`/skupiny/${last}`);
  if (ids.length > 0) redirect(`/skupiny/${ids[0]}`);
  redirect("/");
}
