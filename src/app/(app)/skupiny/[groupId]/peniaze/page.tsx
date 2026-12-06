import Link from "next/link";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";
import { StatusChip } from "@/components/status-chip";
import { loadMonth } from "@/lib/documents";
import { formatCents, formatShortDate, monthTitle } from "@/lib/format";
import { getGroupContext, getMembers } from "@/lib/group";
import { monthlyStatements } from "@/lib/monthly";
import { parseMonth, shiftMonth } from "@/lib/time";
import { DocumentLinks, type DocRow } from "@/components/documents";
import { signedDocuments } from "@/lib/document-rows";
import { MonthActions } from "./month-actions";

export const metadata = { title: "Mesačné vyúčtovanie" };

export default async function MonthPage({ params, searchParams }: { params: Promise<{ groupId: string }>; searchParams: Promise<{ m?: string }> }) {
  const { groupId } = await params;
  const { m } = await searchParams;
  const { supabase, user, isManager } = await getGroupContext(groupId);
  const { year, month } = parseMonth(m);
  const key = `${year}-${String(month).padStart(2, "0")}`;

  const [{ events, payouts }, members, { data: closed }] = await Promise.all([
    loadMonth(supabase, groupId, key),
    getMembers(groupId),
    supabase.from("monthly_settlements").select("closed_at").eq("group_id", groupId).eq("month", `${key}-01`).maybeSingle(),
  ]);
  const nameOf = new Map(members.map((x) => [x.user_id, x.profiles?.full_name || x.profiles?.email || "Člen"]));
  const statements = monthlyStatements(events, payouts).sort((a, b) => (nameOf.get(a.userId) ?? "").localeCompare(nameOf.get(b.userId) ?? "", "sk"));
  const open = events.filter((e) => e.status !== "zrusene" && e.status !== "vyuctovane");
  const eventIds = events.map((e) => e.id);

  const { data: docRows } = await supabase
    .from("documents")
    .select("id, user_id, type, role, status, file_name, storage_path, total_cents, event_id, period, created_at")
    .eq("group_id", groupId)
    .eq("status", "vytvoreny")
    .or(`period.eq.${key}-01${eventIds.length ? `,event_id.in.(${eventIds.join(",")})` : ""}`)
    .order("created_at");
  const docs: DocRow[] = await signedDocuments(supabase, docRows ?? [], nameOf);
  const total = statements.reduce((s, x) => s + x.totalCents, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link href={`?m=${shiftMonth(year, month, -1)}`} aria-label="Predchádzajúci mesiac" className="btn-outline size-11 min-h-0 px-0"><IconChevronLeft /></Link>
        <div className="text-center">
          <h2 className="font-display text-[22px] font-bold">{monthTitle(year, month)}</h2>
          <p className="text-xs text-muted" data-testid="month-status">{closed ? `Uzavretý ${formatShortDate(closed.closed_at)}` : "Otvorený"}</p>
        </div>
        <Link href={`?m=${shiftMonth(year, month, 1)}`} aria-label="Nasledujúci mesiac" className="btn-outline size-11 min-h-0 px-0"><IconChevronRight /></Link>
      </div>

      <section className="flex flex-col gap-2" aria-label="Podujatia mesiaca">
        <h3 className="h2 px-1">Podujatia</h3>
        {events.length === 0 && <p className="px-1 text-sm text-muted">V tomto mesiaci nie sú žiadne podujatia.</p>}
        {events.map((e) => (
          <Link key={e.id} href={`/skupiny/${groupId}/podujatia/${e.id}${e.status === "zrusene" ? "" : "/vyuctovanie"}`} className="card flex items-center justify-between gap-3 py-3">
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-semibold">{e.title}</span>
              <span className="text-xs text-muted">{formatShortDate(e.startsAt)}{e.city ? ` · ${e.city}` : ""}</span>
            </span>
            <StatusChip status={e.status as never} />
          </Link>
        ))}
      </section>

      <section className="card flex flex-col gap-3" aria-label="Výplaty za mesiac">
        <h3 className="h2">Výplaty za mesiac</h3>
        <p className="text-xs text-muted">Herci, manažér a produkcia – z vyúčtovaných podujatí. Za podujatie jedna suma (podiel + cestovné, prípadne honorár produkcie).</p>
        {statements.length === 0 ? (
          <p className="text-sm text-muted">Zatiaľ nič – žiadne vyúčtované podujatie.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-[#EFEAE0]">
            {statements.map((s) => (
              <li key={s.userId} className="flex items-center justify-between gap-3 py-2.5" data-testid={`statement-${s.userId}`}>
                <span className="flex flex-col">
                  <span className={s.userId === user.id ? "font-semibold" : ""}>{nameOf.get(s.userId) ?? "Člen"}</span>
                  <span className="text-xs text-muted">{s.items.length} {s.items.length === 1 ? "podujatie" : s.items.length < 5 ? "podujatia" : "podujatí"}</span>
                </span>
                <strong>{formatCents(s.totalCents)}</strong>
              </li>
            ))}
            <li className="flex items-center justify-between py-2.5 text-sm text-muted"><span>Spolu</span><span>{formatCents(total)}</span></li>
          </ul>
        )}
      </section>

      {isManager && (
        <MonthActions
          groupId={groupId}
          month={key}
          closed={Boolean(closed)}
          openCount={open.length}
        />
      )}

      <section className="flex flex-col gap-2" aria-label="Dokumenty">
        <h3 className="h2 px-1">{isManager ? "Dokumenty" : "Moje dokumenty"}</h3>
        {docs.length === 0 ? (
          <p className="px-1 text-sm text-muted">{closed ? "Žiadne dokumenty." : "Dokumenty vzniknú po uzavretí mesiaca."}</p>
        ) : (
          <DocumentLinks rows={docs} showName={isManager} />
        )}
      </section>
    </div>
  );
}
