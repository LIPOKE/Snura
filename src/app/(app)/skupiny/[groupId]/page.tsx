import Link from "next/link";
import { EVENT_BAR, StatusChip } from "@/components/status-chip";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";
import { formatDate, formatRange, monthTitle } from "@/lib/format";
import { getGroupContext, getMembers } from "@/lib/group";
import { dayKey, dayKeysBetween, monthGrid, parseMonth, shiftMonth } from "@/lib/time";
import type { EventStatus } from "@/lib/roles";

export const metadata = { title: "Kalendár" };

const MEMBER_COLORS = ["#FF8A4C", "#3BC9DB", "#B197FC", "#51CF66", "#F783AC", "#FCC419", "#748FFC", "#20C997"];
const WEEKDAYS = ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"];

type Item =
  | { kind: "event"; id: string; title: string; starts: string; ends: string | null; status: EventStatus; city: string | null }
  | { kind: "activity"; id: string; title: string; starts: string; ends: string }
  | { kind: "busy"; userId: string; name: string; color: string; starts: string; ends: string };

export default async function CalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ groupId: string }>;
  searchParams: Promise<{ m?: string; d?: string }>;
}) {
  const { groupId } = await params;
  const sp = await searchParams;
  const { supabase, user, isManager } = await getGroupContext(groupId);
  const { year, month } = parseMonth(sp.m);
  const grid = monthGrid(year, month);
  const mParam = `${year}-${String(month).padStart(2, "0")}`;

  const [events, activities, busy, members] = await Promise.all([
    supabase
      .from("events")
      .select("id, title, starts_at, ends_at, status, city")
      .eq("group_id", groupId)
      .neq("status", "zrusene")
      .lt("starts_at", grid.to)
      .gte("starts_at", new Date(new Date(grid.from).getTime() - 86_400_000).toISOString())
      .order("starts_at"),
    supabase.from("activities").select("id, title, starts_at, ends_at").lt("starts_at", grid.to).gt("ends_at", grid.from).order("starts_at"),
    isManager ? supabase.rpc("group_busy", { p_group: groupId, p_from: grid.from, p_to: grid.to }) : Promise.resolve({ data: [] }),
    getMembers(groupId),
  ]);

  const colorOf = new Map(members.map((m, i) => [m.user_id, MEMBER_COLORS[i % MEMBER_COLORS.length]]));
  const nameOf = new Map(members.map((m) => [m.user_id, m.profiles?.full_name || m.profiles?.email || "Člen"]));

  const byDay = new Map<string, Item[]>();
  const push = (keys: string[], item: Item) =>
    keys.forEach((k) => byDay.set(k, [...(byDay.get(k) ?? []), item]));

  for (const e of events.data ?? [])
    push([dayKey(e.starts_at)], { kind: "event", id: e.id, title: e.title, starts: e.starts_at, ends: e.ends_at, status: e.status, city: e.city });
  for (const a of activities.data ?? [])
    push(dayKeysBetween(a.starts_at, a.ends_at), { kind: "activity", id: a.id, title: a.title, starts: a.starts_at, ends: a.ends_at });
  for (const b of busy.data ?? []) {
    if (b.user_id === user.id) continue; // vlastné aktivity už vidím s názvom
    push(dayKeysBetween(b.starts_at, b.ends_at), {
      kind: "busy",
      userId: b.user_id,
      name: nameOf.get(b.user_id) ?? "Člen",
      color: colorOf.get(b.user_id) ?? "#8C8696",
      starts: b.starts_at,
      ends: b.ends_at,
    });
  }
  for (const list of byDay.values()) list.sort((a, b) => a.starts.localeCompare(b.starts));

  const today = dayKey(new Date());
  const selected = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : grid.days.some((d) => d.key === today && d.inMonth) ? today : undefined;
  const selectedItems = selected ? (byDay.get(selected) ?? []) : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link href={`?m=${shiftMonth(year, month, -1)}`} aria-label="Predchádzajúci mesiac" className="btn-outline size-11 min-h-0 px-0">
          <IconChevronLeft />
        </Link>
        <h2 className="font-display text-[22px] font-bold">{monthTitle(year, month)}</h2>
        <Link href={`?m=${shiftMonth(year, month, 1)}`} aria-label="Nasledujúci mesiac" className="btn-outline size-11 min-h-0 px-0">
          <IconChevronRight />
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="grid grid-cols-7 border-b border-line">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-2 text-center text-[11px] font-semibold tracking-wider text-muted uppercase">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {grid.days.map((d) => {
            const items = byDay.get(d.key) ?? [];
            const isSel = d.key === selected;
            return (
              <Link
                key={d.key}
                href={`?m=${mParam}&d=${d.key}`}
                scroll={false}
                aria-label={`${d.day}. ${items.length ? `– ${items.length} položiek` : ""}`}
                aria-current={isSel ? "date" : undefined}
                className={`flex min-h-16 min-w-0 flex-col gap-1 border-r border-b border-[#EFEAE0] p-1 sm:min-h-24 sm:p-1.5 ${d.inMonth ? "" : "bg-[#FAF8F3]"} ${isSel ? "ring-2 ring-kobalt ring-inset" : ""}`}
              >
                <span
                  className={`flex size-6 items-center justify-center rounded-full font-display text-[13px] font-bold ${d.key === today ? "bg-ziarovka text-noc" : d.inMonth ? "text-noc" : "text-[#8C8696]"}`}
                >
                  {d.day}
                </span>
                {items.slice(0, 3).map((it, i) => (
                  <CellItem key={i} item={it} />
                ))}
                {items.length > 3 && <span className="text-[10px] text-muted">+{items.length - 3}</span>}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1.5 px-1 text-xs text-ink-2">
        <Legend className="border-2 border-dashed border-[#B87414] bg-ziarovka-tint">Návrh</Legend>
        <Legend className="bg-kobalt">Potvrdené</Legend>
        <Legend className="bg-noc">Zazmluvnené</Legend>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#D9480F]" />Moja aktivita</span>
        {isManager && <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#8C8696]" />Obsadenosť člena</span>}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Link href={`/aktivity/nova${selected ? `?d=${selected}` : ""}`} className="btn-outline px-2 text-sm whitespace-nowrap">
          + Moja aktivita
        </Link>
        {isManager && (
          <Link href={`/skupiny/${groupId}/podujatia/novy${selected ? `?d=${selected}` : ""}`} className="btn-accent px-2 text-sm whitespace-nowrap">
            + Navrhnúť podujatie
          </Link>
        )}
      </div>
      {isManager && (
        <Link href={`/skupiny/${groupId}/hladanie?m=${mParam}`} className="btn-outline text-sm">
          Hľadať termín – kto je kedy voľný
        </Link>
      )}

      {selected && (
        <section className="flex flex-col gap-2" aria-label="Detail dňa">
          <h2 className="h2 px-1 first-letter:uppercase">{formatDate(`${selected}T12:00:00Z`)}</h2>
          {selectedItems.length === 0 && <p className="px-1 text-sm text-muted">V tento deň nič nie je.</p>}
          {selectedItems.map((it, i) =>
            it.kind === "event" ? (
              <Link key={i} href={`/skupiny/${groupId}/podujatia/${it.id}`} className="card flex flex-col gap-1.5">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{it.title}</span>
                  <StatusChip status={it.status} />
                </span>
                <span className="text-sm text-muted">
                  {formatRange(it.starts, it.ends)}
                  {it.city ? ` · ${it.city}` : ""}
                </span>
              </Link>
            ) : it.kind === "activity" ? (
              <Link key={i} href={`/aktivity/${it.id}`} className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3">
                <span className="w-24 shrink-0 text-[13px] text-muted">{formatRange(it.starts, it.ends)}</span>
                <span className="h-7 w-1 shrink-0 rounded bg-[#D9480F]" />
                <span>{it.title}</span>
              </Link>
            ) : (
              <div key={i} className="flex items-center gap-3 rounded-2xl bg-white/60 px-3.5 py-3">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: it.color }} />
                <span className="font-medium">{it.name}</span>
                <span className="text-sm text-muted">Obsadené {formatRange(it.starts, it.ends)}</span>
              </div>
            ),
          )}
        </section>
      )}
    </div>
  );
}

function Legend({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2.5 w-5 rounded ${className}`} />
      {children}
    </span>
  );
}

function CellItem({ item }: { item: Item }) {
  if (item.kind === "event") {
    return (
      <span className={`block truncate rounded px-1 text-[10px] leading-4 font-semibold sm:text-xs ${EVENT_BAR[item.status]}`}>
        <span className="hidden sm:inline">{item.title}</span>
        <span className="sm:hidden">&nbsp;</span>
      </span>
    );
  }
  const color = item.kind === "activity" ? "#D9480F" : item.color;
  return (
    <span className="flex min-w-0 items-center gap-1 text-[10px] text-ink-2 sm:text-xs">
      <span className="size-2 shrink-0 rounded-full" style={{ background: color }} />
      <span className="hidden truncate sm:inline">{item.kind === "activity" ? item.title : `${item.name.split(" ")[0]} – obsadené`}</span>
    </span>
  );
}
