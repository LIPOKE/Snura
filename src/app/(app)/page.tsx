import Link from "next/link";
import { DateBadge } from "@/components/date-badge";
import { RespondButtons } from "@/components/respond-buttons";
import { StatusChip } from "@/components/status-chip";
import { formatDate, formatRange, formatTime } from "@/lib/format";
import { rolesLabel } from "@/lib/roles";
import { requireUser } from "@/lib/supabase/server";
import { CreateGroupForm, PendingInvitation } from "./home-forms";

export default async function Home() {
  const { supabase, user } = await requireUser();
  const now = new Date().toISOString();
  const in14 = new Date(Date.now() + 14 * 86_400_000).toISOString();

  const [profile, groups, toAnswer, upcoming, activities, invitations] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).single(),
    supabase.from("group_members").select("group_id, roles, groups(name)").eq("user_id", user.id),
    supabase
      .from("event_participants")
      .select("status, events!inner(id, title, starts_at, ends_at, city, status, group_id, groups(name))")
      .eq("user_id", user.id)
      .eq("status", "caka")
      .eq("events.status", "navrh")
      .gte("events.starts_at", now),
    supabase
      .from("event_participants")
      .select("status, events!inner(id, title, starts_at, ends_at, city, status, group_id, groups(name))")
      .eq("user_id", user.id)
      .neq("status", "caka")
      .neq("events.status", "zrusene")
      .gte("events.starts_at", now)
      .lte("events.starts_at", in14),
    supabase.from("activities").select("id, title, starts_at, ends_at").gte("ends_at", now).lte("starts_at", in14).order("starts_at"),
    supabase.rpc("my_pending_invitations"),
  ]);

  const firstName = (profile.data?.full_name || "").split(" ")[0];
  const answer = (toAnswer.data ?? []).sort((a, b) => a.events.starts_at.localeCompare(b.events.starts_at));
  const agenda = [
    ...(upcoming.data ?? []).map((p) => ({
      kind: "event" as const,
      id: p.events.id,
      href: `/skupiny/${p.events.group_id}/podujatia/${p.events.id}`,
      title: `${p.events.title}${p.events.city ? ` · ${p.events.city}` : ""}`,
      starts: p.events.starts_at,
      ends: p.events.ends_at,
      sub: p.status === "odmietol" ? "Odmietol/-a si" : undefined,
    })),
    ...(activities.data ?? []).map((a) => ({
      kind: "activity" as const,
      id: a.id,
      href: `/aktivity/${a.id}`,
      title: a.title,
      starts: a.starts_at,
      ends: a.ends_at,
      sub: undefined,
    })),
  ].sort((a, b) => a.starts.localeCompare(b.starts));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted">{formatDate(now)}</p>
        <h1 className="h1 mt-1">
          Ahoj{firstName ? ` ${firstName}` : ""}
          {answer.length > 0 ? `, máš ${answer.length} ${answer.length === 1 ? "termín" : answer.length < 5 ? "termíny" : "termínov"} na schválenie` : ""}
        </h1>
      </div>

      {(invitations.data ?? []).map((inv) => (
        <PendingInvitation key={inv.id} id={inv.id} groupName={inv.group_name} roles={rolesLabel(inv.roles)} />
      ))}

      {answer.map(({ events: e }) => (
        <section key={e.id} className="card flex flex-col gap-3.5 rounded-[20px] p-[18px]" aria-label={`Termín ${e.title}`}>
          <div className="flex items-center justify-between gap-2">
            <StatusChip status={e.status} />
            <span className="text-xs text-muted">{e.groups?.name}</span>
          </div>
          <Link href={`/skupiny/${e.group_id}/podujatia/${e.id}`} className="flex items-center gap-3.5">
            <DateBadge iso={e.starts_at} />
            <span className="flex flex-col gap-0.5">
              <span className="font-display text-xl font-bold">{e.title}</span>
              <span className="text-sm text-ink-2">
                {formatDate(e.starts_at).split(" ")[0]} · {formatRange(e.starts_at, e.ends_at)}
                {e.city ? ` · ${e.city}` : ""}
              </span>
            </span>
          </Link>
          <RespondButtons eventId={e.id} userId={user.id} current="caka" />
        </section>
      ))}

      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between px-1">
          <h2 className="h2">Najbližšie 2 týždne</h2>
          <Link href="/aktivity/nova" className="text-sm font-medium text-kobalt">+ Moja aktivita</Link>
        </div>
        {agenda.length === 0 && <p className="px-1 text-sm text-muted">Nič naplánované.</p>}
        {agenda.map((a) => (
          <Link
            key={`${a.kind}-${a.id}`}
            href={a.href}
            className={`flex items-center gap-3 rounded-2xl px-3.5 py-3 ${a.kind === "event" ? "bg-noc text-papier" : "bg-white"}`}
          >
            <span className={`w-20 shrink-0 text-[13px] ${a.kind === "event" ? "text-[#CFCAD8]" : "text-muted"}`}>
              {new Date(a.starts).toLocaleDateString("sk-SK", { timeZone: "Europe/Bratislava", day: "numeric", month: "numeric" })} {formatTime(a.starts)}
            </span>
            <span className={`h-7 w-1 shrink-0 rounded ${a.kind === "event" ? "bg-ziarovka" : "bg-[#D9480F]"}`} />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[15px]">{a.title}</span>
              {a.sub && <span className="text-xs opacity-75">{a.sub}</span>}
            </span>
          </Link>
        ))}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="h2 px-1">Moje skupiny</h2>
        {(groups.data ?? []).length === 0 && (
          <p className="px-1 text-sm text-muted">Zatiaľ nie si v žiadnej skupine. Počkaj na pozvánku od manažéra alebo založ vlastnú.</p>
        )}
        {(groups.data ?? []).map((g) => (
          <Link key={g.group_id} href={`/skupiny/${g.group_id}`} className="card flex items-center justify-between">
            <span className="font-semibold">{g.groups?.name}</span>
            <span className="text-sm text-muted">{rolesLabel(g.roles)}</span>
          </Link>
        ))}
        <CreateGroupForm />
      </section>
    </div>
  );
}
