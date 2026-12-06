import Link from "next/link";
import { Logo } from "@/components/logo";
import { formatShortDate } from "@/lib/format";
import { rolesLabel } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { AcceptButton } from "./accept";

export const metadata = { title: "Pozvánka" };

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const [{ data: preview }, { data: auth }] = await Promise.all([
    supabase.rpc("invitation_preview", { p_token: token }),
    supabase.auth.getUser(),
  ]);
  const inv = preview?.[0];
  const user = auth.user;
  const next = `/pozvanka/${token}`;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-8 px-5 py-8">
      <Logo size={26} />
      {!inv ? (
        <p className="text-muted">Pozvánka neexistuje. Skontroluj odkaz alebo požiadaj manažéra o novú.</p>
      ) : inv.status !== "caka" ? (
        <div className="flex flex-col gap-3">
          <h1 className="h1">Pozvánka už neplatí</h1>
          <p className="text-muted">
            {inv.status === "prijata" ? "Pozvánka už bola prijatá." : inv.status === "expirovana" ? "Platnosť pozvánky vypršala." : "Pozvánku manažér zrušil."}
          </p>
          <Link href="/" className="btn-primary">Prejsť do aplikácie</Link>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <div>
            <p className="text-sm text-muted">Pozvánka do skupiny</p>
            <h1 className="h1 mt-1">{inv.group_name}</h1>
            <p className="mt-2 text-ink-2">
              Úloha: <strong>{rolesLabel(inv.roles)}</strong> · pre {inv.email} · platí do {formatShortDate(inv.expires_at)}
            </p>
          </div>
          {!user ? (
            <div className="flex flex-col gap-2.5">
              <Link href={`/registracia?next=${encodeURIComponent(next)}`} className="btn-accent">Zaregistrovať sa</Link>
              <Link href={`/prihlasenie?next=${encodeURIComponent(next)}`} className="btn-outline">Už mám účet – prihlásiť sa</Link>
            </div>
          ) : user.email?.toLowerCase() !== inv.email ? (
            <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-3 text-sm text-chyba">
              Si prihlásený/-á ako {user.email}, ale pozvánka je pre {inv.email}. Odhlás sa a prihlás sa správnym účtom.
            </p>
          ) : (
            <AcceptButton token={token} />
          )}
        </div>
      )}
    </div>
  );
}
