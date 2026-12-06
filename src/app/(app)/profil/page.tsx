import Link from "next/link";
import { ProfileForm } from "@/components/profile-form";
import { CalendarFeed } from "@/components/calendar-feed";
import { PushToggle } from "@/components/push-toggle";
import { requireUser } from "@/lib/supabase/server";

export const metadata = { title: "Profil" };

export default async function ProfilePage() {
  const { supabase, user } = await requireUser();
  const [{ data: profile }, { data: priv }, { data: feed }] = await Promise.all([
    supabase.from("profiles").select("full_name, phone").eq("id", user.id).single(),
    supabase.from("profiles_private").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("calendar_feeds").select("created_at").eq("user_id", user.id).maybeSingle(),
  ]);
  return (
    <div className="flex flex-col gap-5">
      <div className="px-1">
        <h1 className="h1">Môj profil</h1>
        <p className="mt-1 text-sm text-muted">{user.email}</p>
      </div>
      <ProfileForm userId={user.id} profile={profile ?? { full_name: "", phone: null }} priv={priv} />
      <Link href="/dokumenty" className="card flex items-center justify-between">
        <span className="font-semibold">Moje dokumenty</span>
        <span className="text-sm text-muted">zmluvy a podklady k faktúram →</span>
      </Link>
      <PushToggle />
      <CalendarFeed active={!!feed} />
      <div className="flex flex-col gap-2.5 border-t border-line pt-5">
        <Link href="/nove-heslo" className="btn-outline">Zmeniť heslo</Link>
        <form action="/auth/odhlasit" method="post">
          <button type="submit" className="btn-ghost w-full">Odhlásiť sa</button>
        </form>
      </div>
    </div>
  );
}
