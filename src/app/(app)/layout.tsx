import { AppShell } from "@/components/app-shell";
import { initials } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).single();
  return <AppShell initials={initials(profile?.full_name || user.email || "?")}>{children}</AppShell>;
}
