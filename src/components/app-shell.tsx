import Link from "next/link";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";

export function AppShell({ children, initials }: { children: React.ReactNode; initials: string }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col">
      <header className="flex items-center justify-between px-5 pt-5 pb-3">
        <Link href="/" aria-label="Šnúra – prehľad">
          <Logo />
        </Link>
        <Link
          href="/profil"
          aria-label="Môj profil"
          className="flex size-10 items-center justify-center rounded-full bg-noc text-sm font-semibold text-papier"
        >
          {initials}
        </Link>
      </header>
      <main className="flex-1 px-4 pb-28">{children}</main>
      <NavLinks />
    </div>
  );
}
