import { AppShell } from "@/components/app-shell";
import { initials } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser();
  const [{ data: profile }, { count }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).single(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
  ]);
  return (
    <AppShell initials={initials(profile?.full_name || user.email || "?")} unread={count ?? 0}>
      {children}
    </AppShell>
  );
}
