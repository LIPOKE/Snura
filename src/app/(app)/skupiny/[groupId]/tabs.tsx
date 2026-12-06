"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function GroupTabs({ groupId, level }: { groupId: string; level: number }) {
  const path = usePathname();
  const base = `/skupiny/${groupId}`;
  const tabs = [
    { href: base, label: "Kalendár", active: path === base || path.startsWith(`${base}/hladanie`) },
    { href: `${base}/podujatia`, label: "Podujatia", active: path.startsWith(`${base}/podujatia`) },
    ...(level >= 2 ? [{ href: `${base}/peniaze`, label: "Peniaze", active: path.startsWith(`${base}/peniaze`) }] : []),
    { href: `${base}/clenovia`, label: "Členovia", active: path.startsWith(`${base}/clenovia`) },
  ];
  return (
    <nav aria-label="Sekcie skupiny" className="flex rounded-xl bg-papier-2 p-1">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={`flex min-h-10 flex-1 items-center justify-center rounded-[9px] text-sm ${t.active ? "bg-white font-semibold text-noc" : "font-medium text-ink-2"}`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
