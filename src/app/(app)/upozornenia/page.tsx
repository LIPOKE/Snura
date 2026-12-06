import Link from "next/link";
import { formatShortDate, formatTime } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";
import { MarkRead } from "./mark-read";

export const metadata = { title: "Upozornenia" };

const KIND_LABEL: Record<string, string> = {
  termin: "Termín na potvrdenie",
  zajtra: "Zajtra",
  cestovne: "Cestovné",
  vyuctovanie: "Vyúčtovanie",
};

/** Pripomienky pre prihláseného člena; po otvorení sa označia ako prečítané. */
export default async function NotificationsPage() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase
    .from("notifications")
    .select("id, kind, title, body, url, created_at, read_at, groups(name)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  const items = data ?? [];
  const hasUnread = items.some((n) => !n.read_at);
  return (
    <div className="flex flex-col gap-4">
      <div className="px-1">
        <h1 className="h1">Upozornenia</h1>
        <p className="mt-1 text-sm text-muted">Pripomienky termínov, podujatí, cestovného a vyúčtovania. Na mobil ich zapneš v Profile.</p>
      </div>
      {hasUnread && <MarkRead />}
      {items.length === 0 && <p className="px-1 text-sm text-muted">Zatiaľ žiadne upozornenia.</p>}
      <ul className="flex flex-col gap-2">
        {items.map((n) => {
          const content = (
            <>
              <span className="flex items-center justify-between gap-2 text-xs text-muted">
                <span className={n.read_at ? "" : "font-semibold text-kobalt"}>
                  {!n.read_at && <span className="mr-1.5 inline-block size-2 rounded-full bg-kobalt align-middle" />}
                  {KIND_LABEL[n.kind] ?? "Upozornenie"}
                  {n.groups?.name ? ` · ${n.groups.name}` : ""}
                </span>
                <span>{formatShortDate(n.created_at)} {formatTime(n.created_at)}</span>
              </span>
              <span className="font-semibold">{n.title}</span>
              {n.body && <span className="text-sm text-ink-2">{n.body}</span>}
            </>
          );
          return (
            <li key={n.id} aria-label={`Upozornenie ${n.title}`}>
              {n.url ? (
                <Link href={n.url} className="card flex flex-col gap-1">{content}</Link>
              ) : (
                <div className="card flex flex-col gap-1">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
