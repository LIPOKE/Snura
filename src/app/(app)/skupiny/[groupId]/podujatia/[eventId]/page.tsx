import Link from "next/link";
import { notFound } from "next/navigation";
import { DateBadge } from "@/components/date-badge";
import { RespondButtons } from "@/components/respond-buttons";
import { StatusChip } from "@/components/status-chip";
import { formatDate, formatRange, formatShortDate, formatTime } from "@/lib/format";
import { getGroupContext } from "@/lib/group";
import { PARTICIPANT_STATUS_LABEL } from "@/lib/roles";
import { CancelEventButton } from "./cancel";

export default async function EventDetail({ params }: { params: Promise<{ groupId: string; eventId: string }> }) {
  const { groupId, eventId } = await params;
  const { supabase, user, isManager } = await getGroupContext(groupId);
  const { data: e } = await supabase
    .from("events")
    .select("*, event_participants(user_id, status, confirmed_by, responded_at, profiles!event_participants_user_id_fkey(full_name, email))")
    .eq("id", eventId)
    .eq("group_id", groupId)
    .maybeSingle();
  if (!e) notFound();

  const open = e.status === "navrh" || e.status === "potvrdene";
  const parts = [...e.event_participants].sort((a, b) =>
    (a.profiles?.full_name ?? "").localeCompare(b.profiles?.full_name ?? "", "sk"),
  );
  const nameOf = (id: string | null) => {
    const p = parts.find((x) => x.user_id === id);
    return p?.profiles?.full_name || p?.profiles?.email || "manažér";
  };
  const me = parts.find((p) => p.user_id === user.id);
  const confirmed = parts.filter((p) => p.status === "potvrdil").length;

  return (
    <div className="flex flex-col gap-4">
      <section className="card flex flex-col gap-3.5 rounded-[20px]">
        <div className="flex items-center justify-between gap-2">
          <StatusChip status={e.status} />
          <span className="text-xs text-muted">{e.type}</span>
        </div>
        <div className="flex items-center gap-3.5">
          <DateBadge iso={e.starts_at} />
          <div className="flex flex-col gap-0.5">
            <h2 className="font-display text-xl font-bold">{e.title}</h2>
            <p className="text-sm text-ink-2 first-letter:uppercase">
              {formatDate(e.starts_at)} · {formatRange(e.starts_at, e.ends_at)}
              {e.city ? ` · ${e.city}` : ""}
            </p>
          </div>
        </div>
        {e.note && <p className="text-sm whitespace-pre-line text-ink-2">{e.note}</p>}
        {me && open && (
          <div className="flex flex-col gap-2 border-t border-line pt-3.5">
            <p className="text-sm font-medium">
              Tvoja odpoveď: <span className="text-muted">{PARTICIPANT_STATUS_LABEL[me.status]}</span>
            </p>
            <RespondButtons eventId={e.id} userId={user.id} current={me.status} />
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2" aria-label="Účastníci">
        <h3 className="h2 px-1">
          Účastníci <span className="text-sm font-normal text-muted">· potvrdili {confirmed} z {parts.length}</span>
        </h3>
        {parts.map((p) => {
          const name = p.profiles?.full_name || p.profiles?.email || "Člen";
          const byOther = p.confirmed_by && p.confirmed_by !== p.user_id;
          return (
            <div key={p.user_id} className="card flex flex-col gap-2.5 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">
                  {name}
                  {p.user_id === user.id ? " (ty)" : ""}
                </span>
                <span
                  className={`chip ${p.status === "potvrdil" ? "bg-kobalt text-white" : p.status === "odmietol" ? "bg-red-50 text-chyba" : "bg-papier-2 text-ink-2"}`}
                >
                  {PARTICIPANT_STATUS_LABEL[p.status]}
                </span>
              </div>
              {p.responded_at && (
                <p className="text-xs text-muted">
                  {byOther ? `Za člena zadal/-a ${nameOf(p.confirmed_by)}` : "Odpovedal/-a sám/sama"} · {formatShortDate(p.responded_at)} {formatTime(p.responded_at)}
                </p>
              )}
              {isManager && open && p.user_id !== user.id && (
                <RespondButtons eventId={e.id} userId={p.user_id} current={p.status} forName={name} compact />
              )}
            </div>
          );
        })}
      </section>

      {isManager && e.status !== "zrusene" && (
        <div className="grid grid-cols-2 gap-2.5">
          <Link href={`/skupiny/${groupId}/podujatia/${e.id}/upravit`} className="btn-outline">
            Upraviť
          </Link>
          <CancelEventButton groupId={groupId} eventId={e.id} />
        </div>
      )}
    </div>
  );
}
