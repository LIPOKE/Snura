import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { NewPasswordForm } from "./form";

export const metadata = { title: "Nastavenie hesla" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; pozvanka?: string }> }) {
  const { next = "/", pozvanka } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/prihlasenie?chyba=odkaz");
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).single();

  return (
    <>
      <div>
        <h1 className="h1">{pozvanka ? "Vitaj v Šnúre" : "Nové heslo"}</h1>
        <p className="mt-2 text-muted">
          {pozvanka ? `Nastav si heslo pre ${user.email}. Meno si môžeš upraviť.` : `Účet ${user.email}`}
        </p>
      </div>
      <NewPasswordForm next={next} withName={Boolean(pozvanka)} fullName={profile?.full_name ?? ""} />
    </>
  );
}
