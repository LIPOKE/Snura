import Link from "next/link";
import { SignInForm } from "./form";

export const metadata = { title: "Prihlásenie" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; chyba?: string }> }) {
  const { next = "/", chyba } = await searchParams;
  return (
    <>
      <div>
        <h1 className="h1">Prihlásenie</h1>
        <p className="mt-2 text-muted">Spoločný kalendár a termíny tvojho tímu.</p>
      </div>
      {chyba && (
        <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-3 text-sm text-chyba">
          Odkaz je neplatný alebo vypršal. Skúste sa prihlásiť alebo požiadajte o nový.
        </p>
      )}
      <SignInForm next={next} />
      <div className="flex flex-col gap-2 text-sm">
        <Link href={`/registracia${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-kobalt">
          Nemáš účet? Zaregistruj sa
        </Link>
        <Link href="/zabudnute-heslo" className="text-kobalt">
          Zabudnuté heslo
        </Link>
      </div>
    </>
  );
}
