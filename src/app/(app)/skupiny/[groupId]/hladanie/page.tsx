import Link from "next/link";
import { notFound } from "next/navigation";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";
import { availability, parseHm, type BusyInterval } from "@/lib/availability";
import { formatDate, formatRange, monthTitle } from "@/lib/format";
import { getGroupContext, getMembers } from "@/lib/group";
import { dayKey, monthGrid, parseMonth, shiftMonth } from "@/lib/time";

export const metadata = { title: "Hľadanie termínu" };

const WEEKDAYS = ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"];

/** Hľadanie termínu (len manažér): koľko členov je voľných v zvolenom okne každého dňa. */
export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ groupId: string }>;
  searchParams: Promise<{ m?: string; d?: string; od?: string; do?: string; kto?: string }>;
}) {
  const { groupId } = await params;
  const sp = await searchParams;
  const { supabase, isManager } = await getGroupContext(groupId);
  if (!isManager) notFound();

  const from = parseHm(sp.od) != null ? sp.od! : "19:00";
  const to = parseHm(sp.do) != null ? sp.do! : "23:00";
  const { year, month } = parseMonth(sp.m);
  const grid = monthGrid(year, month);
  const mParam = `${year}-${String(month).padStart(2, "0")}`;

  const members = await getMembers(groupId);
  const nameOf = new Map(members.map((m) => [m.user_id, m.profiles?.full_name || m.profiles?.email || "Člen"]));
  // predvolene herci a manažéri (tí hrajú); "kto=vsetci" zahrnie všetkých
  const everyone = sp.kto === "vsetci";
  const memberIds = members.filter((m) => everyone || m.roles.includes("herec") || m.roles.includes("manazer")).map((m) => m.user_id);

  const queryTo = new Date(new Date(grid.to).getTime() + 86_400_000).toISOString(); // okno cez polnoc
  const [{ data: busyRows }, { data: ownEvents }] = await Promise.all([
    supabase.rpc("group_busy", { p_group: groupId, p_from: grid.from, p_to: queryTo }),
    supabase
      .from("events")
      .select("starts_at, ends_at, event_participants(user_id, status)")
      .eq("group_id", groupId)
      .neq("status", "zrusene")
      .lt("starts_at", queryTo)
      .gte("starts_at", new Date(new Date(grid.from).getTime() - 86_400_000).toISOString()),
  ]);

  const busy: (BusyInterval & { label: string })[] = (busyRows ?? []).map((b) => ({ userId: b.user_id, starts: b.starts_at, ends: b.ends_at, label: "obsadené" }));
  for (const e of ownEvents ?? []) {
    const ends = e.ends_at ?? new Date(new Date(e.starts_at).getTime() + 2 * 3_600_000).toISOString();
    for (const p of e.event_participants ?? [])
      if (p.status !== "odmietol") busy.push({ userId: p.user_id, starts: e.starts_at, ends, label: "podujatie skupiny" });
  }

  const days = grid.days.filter((d) => d.inMonth).map((d) => d.key);
  const avail = availability(days, memberIds, busy, from, to);
  const total = memberIds.length;
  const today = dayKey(new Date());
  const selected = sp.d && avail.has(sp.d) ? sp.d : undefined;
  const q = (extra: Record<string, string>) =>
    "?" + new URLSearchParams({ m: mParam, od: from, do: to, ...(everyone ? { kto: "vsetci" } : {}), ...extra }).toString();

  const tone = (free: number) =>
    free === total ? "bg-[#D3F9D8] text-[#2B8A3E]" : free >= Math.ceil(total / 2) ? "bg-ziarovka-tint text-[#B87414]" : "bg-[#FFE3E3] text-[#C92A2A]";

  return (
    <div className="flex flex-col gap-4">
      <form className="card flex flex-wrap items-end gap-3" aria-label="Okno hľadania">
        <input type="hidden" name="m" value={mParam} />
        <div className="field w-28">
          <label htmlFor="s-od" className="label">Od</label>
          <input id="s-od" name="od" type="time" defaultValue={from} className="input" />
        </div>
        <div className="field w-28">
          <label htmlFor="s-do" className="label">Do</label>
          <input id="s-do" name="do" type="time" defaultValue={to} className="input" />
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="kto" value="vsetci" defaultChecked={everyone} className="size-5" />
          Všetci členovia
        </label>
        <button type="submit" className="btn-outline">Hľadať</button>
        <p className="w-full text-xs text-muted">
          {everyone ? "Počíta všetkých členov." : "Počíta hercov a manažérov."} Zelená = voľní všetci ({total}).
        </p>
      </form>

      <div className="flex items-center justify-between gap-2">
        <Link href={q({ m: shiftMonth(year, month, -1) })} aria-label="Predchádzajúci mesiac" className="btn-outline size-11 min-h-0 px-0">
          <IconChevronLeft />
        </Link>
        <h2 className="font-display text-[22px] font-bold">{monthTitle(year, month)}</h2>
        <Link href={q({ m: shiftMonth(year, month, 1) })} aria-label="Nasledujúci mesiac" className="btn-outline size-11 min-h-0 px-0">
          <IconChevronRight />
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="grid grid-cols-7 border-b border-line">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-2 text-center text-[11px] font-semibold tracking-wider text-muted uppercase">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {grid.days.map((d) => {
            const a = avail.get(d.key);
            if (!a) return <div key={d.key} className="min-h-14 border-r border-b border-[#EFEAE0] bg-[#FAF8F3]" />;
            const past = d.key < today;
            return (
              <Link
                key={d.key}
                href={q({ d: d.key })}
                scroll={false}
                data-testid={`day-${d.key}`}
                aria-label={`${d.day}. – voľní ${a.free.length} z ${total}`}
                aria-current={d.key === selected ? "date" : undefined}
                className={`flex min-h-14 flex-col items-center gap-1 border-r border-b border-[#EFEAE0] p-1 ${past ? "opacity-40" : ""} ${d.key === selected ? "ring-2 ring-kobalt ring-inset" : ""}`}
              >
                <span className="font-display text-[13px] font-bold">{d.day}</span>
                <span className={`rounded-full px-1.5 text-[11px] font-semibold ${tone(a.free.length)}`}>
                  {a.free.length}/{total}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {selected && (
        <section className="flex flex-col gap-2" aria-label="Detail dňa">
          <h2 className="h2 px-1 first-letter:uppercase">
            {formatDate(`${selected}T12:00:00Z`)} · {from}–{to}
          </h2>
          {memberIds.map((id) => {
            const isFree = avail.get(selected)!.free.includes(id);
            const blocks = busy.filter((b) => b.userId === id && dayKey(b.starts) <= selected && dayKey(new Date(new Date(b.ends).getTime() - 1)) >= selected);
            return (
              <div key={id} className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3">
                <span className={`size-2.5 shrink-0 rounded-full ${isFree ? "bg-[#2B8A3E]" : "bg-[#C92A2A]"}`} />
                <span className="font-medium">{nameOf.get(id)}</span>
                <span className="ml-auto text-right text-sm text-muted">
                  {isFree ? "voľný" : "obsadený"}
                  {blocks.map((b, i) => (
                    <span key={i} className="block text-xs">{formatRange(b.starts, b.ends)} · {b.label}</span>
                  ))}
                </span>
              </div>
            );
          })}
          <Link href={`/skupiny/${groupId}/podujatia/novy?d=${selected}&t=${from}`} className="btn-accent">
            Navrhnúť podujatie v tento deň
          </Link>
        </section>
      )}
    </div>
  );
}
