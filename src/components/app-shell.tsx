import Link from "next/link";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";
import { IconBell } from "./icons";

export function AppShell({ children, initials, unread }: { children: React.ReactNode; initials: string; unread: number }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col">
      <header className="flex items-center justify-between px-5 pt-5 pb-3">
        <Link href="/" aria-label="Šnúra – prehľad">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
        <Link
          href="/upozornenia"
          aria-label={unread ? `Upozornenia – ${unread} neprečítané` : "Upozornenia"}
          className="relative flex size-10 items-center justify-center rounded-full border border-line-2 bg-white text-noc"
        >
          <IconBell />
          {unread > 0 && (
            <span data-testid="unread-count" className="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-chyba px-1 text-[11px] font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Link>
        <Link
          href="/profil"
          aria-label="Môj profil"
          className="flex size-10 items-center justify-center rounded-full bg-noc text-sm font-semibold text-papier"
        >
          {initials}
        </Link>
        </div>
      </header>
      <main className="flex-1 px-4 pb-28">{children}</main>
      <NavLinks />
    </div>
  );
}
