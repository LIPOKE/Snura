import Link from "next/link";
import { DateBadge } from "@/components/date-badge";
import { StatusChip } from "@/components/status-chip";
import { formatRange } from "@/lib/format";
import { getGroupContext } from "@/lib/group";

export const metadata = { title: "Podujatia" };

export default async function EventsPage({ params, searchParams }: { params: Promise<{ groupId: string }>; searchParams: Promise<{ minule?: string }> }) {
  const { groupId } = await params;
  const past = (await searchParams).minule === "1";
  const { supabase, isManager } = await getGroupContext(groupId);
  const now = new Date().toISOString();
  const q = supabase
    .from("events")
    .select("id, title, starts_at, ends_at, city, status, event_participants(status)")
    .eq("group_id", groupId);
  const { data: events } = past
    ? await q.lt("starts_at", now).order("starts_at", { ascending: false }).limit(50)
    : await q.gte("starts_at", now).order("starts_at");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Link href={past ? "?" : "?minule=1"} className="text-sm font-medium text-kobalt">
          {past ? "Zobraziť nadchádzajúce" : "Zobraziť minulé"}
        </Link>
        {isManager && (
          <Link href={`/skupiny/${groupId}/podujatia/novy`} className="btn-accent min-h-11 text-sm">
            + Navrhnúť podujatie
          </Link>
        )}
      </div>
      {(events ?? []).length === 0 && <p className="px-1 text-sm text-muted">{past ? "Žiadne minulé podujatia." : "Žiadne naplánované podujatia."}</p>}
      {(events ?? []).map((e) => {
        const confirmed = e.event_participants.filter((p) => p.status === "potvrdil").length;
        return (
          <Link key={e.id} href={`/skupiny/${groupId}/podujatia/${e.id}`} className="card flex items-center gap-3.5">
            <DateBadge iso={e.starts_at} />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="truncate font-display text-lg font-bold">{e.title}</span>
              <span className="text-sm text-muted">
                {formatRange(e.starts_at, e.ends_at)}
                {e.city ? ` · ${e.city}` : ""}
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <StatusChip status={e.status} />
                {e.status === "navrh" && (
                  <span className="text-xs text-muted">
                    Potvrdili {confirmed} z {e.event_participants.length}
                  </span>
                )}
              </span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
