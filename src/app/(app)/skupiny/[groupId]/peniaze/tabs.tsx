"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function MoneyTabs({ groupId, isManager, unsent }: { groupId: string; isManager: boolean; unsent: number }) {
  const path = usePathname();
  const base = `/skupiny/${groupId}/peniaze`;
  const tabs = [
    { href: base, label: "Mesiac", active: path === base },
    { href: `${base}/budget`, label: "Budget", active: path.startsWith(`${base}/budget`) },
    ...(isManager
      ? [
          { href: `${base}/posta`, label: unsent ? `Na odoslanie (${unsent})` : "Na odoslanie", active: path.startsWith(`${base}/posta`) },
          { href: `${base}/predlohy`, label: "Predlohy", active: path.startsWith(`${base}/predlohy`) },
        ]
      : []),
  ];
  return (
    <nav aria-label="Peniaze" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={`flex min-h-10 shrink-0 items-center rounded-full border px-3.5 text-sm whitespace-nowrap ${t.active ? "border-noc bg-noc font-semibold text-papier" : "border-line-2 bg-white font-medium text-ink-2"}`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
