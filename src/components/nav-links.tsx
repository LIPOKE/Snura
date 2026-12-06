"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconCalendar, IconHome, IconList, IconUser } from "./icons";

const ITEMS = [
  { href: "/", label: "Prehľad", Icon: IconHome, match: (p: string) => p === "/" },
  { href: "/kalendar", label: "Kalendár", Icon: IconCalendar, match: (p: string) => p.startsWith("/skupiny") || p === "/kalendar" },
  { href: "/aktivity", label: "Aktivity", Icon: IconList, match: (p: string) => p.startsWith("/aktivity") },
  { href: "/profil", label: "Profil", Icon: IconUser, match: (p: string) => p.startsWith("/profil") },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav
      aria-label="Hlavné menu"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-noc-2 bg-noc pb-[env(safe-area-inset-bottom)] text-papier"
    >
      <ul className="mx-auto grid max-w-3xl grid-cols-4">
        {ITEMS.map(({ href, label, Icon, match }) => {
          const active = match(path);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${active ? "text-ziarovka" : "text-[#CFCAD8]"}`}
              >
                <Icon />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
