import Link from "next/link";
import { notFound } from "next/navigation";
import { ExpenseForm, ExpenseList } from "@/components/event/expenses";
import { SettlementEditor } from "@/components/event/settlement-editor";
import { TravelRow, type TravelRowData } from "@/components/event/travel";
import { formatCents, formatDate, formatShortDate } from "@/lib/format";
import { getGroupContext } from "@/lib/group";
import { toExpenseRows } from "@/lib/expense-rows";
import { loadSettlementData } from "@/lib/settlement-data";
import type { SettlementResult } from "@/lib/settlement";

export const metadata = { title: "Vyúčtovanie" };

export default async function SettlementPage({ params }: { params: Promise<{ groupId: string; eventId: string }> }) {
  const { groupId, eventId } = await params;
  const { supabase, user, level, isManager } = await getGroupContext(groupId);
  if (level < 2) notFound(); // SPEC 5: produkcia/hudobník/hosť vyúčtovanie nevidia
  const data = await loadSettlementData(supabase, eventId);
  if (!data || data.event.group_id !== groupId) notFound();
  const { event, closed } = data;
  const back = `/skupiny/${groupId}/podujatia/${eventId}`;

  const header = (
    <div className="flex flex-col gap-1 px-1">
      <Link href={back} className="text-sm font-semibold text-ink-2">← {event.title} · {formatShortDate(event.starts_at)}</Link>
      <h2 className="font-display text-2xl font-bold">Vyúčtovanie podujatia</h2>
      {closed && data.settlement?.closed_at && (
        <p className="text-sm text-muted">Uzavreté {formatDate(data.settlement.closed_at)}</p>
      )}
    </div>
  );

  if (event.status === "zrusene")
    return (<div className="flex flex-col gap-4">{header}<p className="card text-sm">Podujatie je zrušené – nevyúčtováva sa.</p></div>);

  if (!data.input)
    return (
      <div className="flex flex-col gap-4">
        {header}
        <div className="card flex flex-col gap-3">
          <p>Chýba spôsob spolupráce a honoráre.</p>
          {isManager ? <Link href={back} className="btn-accent">Vyplniť v detaile podujatia</Link> : <p className="text-sm text-muted">Doplní ich manažér v detaile podujatia.</p>}
        </div>
      </div>
    );

  // Cestovné: manažér a herci, ktorí neodmietli účasť, plus ktokoľvek, kto už má zadané.
  const { data: parts } = await supabase.from("event_participants").select("user_id, status").eq("event_id", eventId);
  const eligible = new Set(
    data.members
      .filter((m) => m.roles.includes("herec") || m.roles.includes("manazer"))
      .filter((m) => parts?.some((p) => p.user_id === m.userId && p.status !== "odmietol"))
      .map((m) => m.userId),
  );
  for (const t of data.travel) eligible.add(t.user_id);
  const { data: myPriv } = await supabase.from("profiles_private").select("vehicle_consumption_l100").eq("user_id", user.id).maybeSingle();
  const lastFuel = data.travel.find((t) => t.user_id === user.id)?.fuel_price_cents ?? data.travel[0]?.fuel_price_cents ?? null;
  const travelRows: TravelRowData[] = [...eligible]
    .map((uid) => {
      const t = data.travel.find((x) => x.user_id === uid);
      return {
        userId: uid,
        name: data.nameOf.get(uid) ?? "Člen",
        km: t?.km ?? null,
        consumption: t ? Number(t.consumption_l100) : uid === user.id && myPriv?.vehicle_consumption_l100 != null ? Number(myPriv.vehicle_consumption_l100) : null,
        fuelPriceCents: t?.fuel_price_cents ?? lastFuel,
        editable: !closed && (uid === user.id || isManager),
      };
    })
    .sort((a, b) => (a.userId === user.id ? -1 : b.userId === user.id ? 1 : a.name.localeCompare(b.name, "sk")));

  const expenseRows = await toExpenseRows(supabase, data.expenses, data.nameOf, user.id, isManager);
  const expensesTotal = data.expenses.reduce((s, e) => s + e.amount_cents, 0);
  const canClose = Boolean(data.settlement) && new Date(event.starts_at) <= new Date();

  return (
    <div className="flex flex-col gap-4">
      {header}
      <SettlementEditor
        groupId={groupId}
        eventId={eventId}
        input={data.input}
        names={Object.fromEntries(data.nameOf)}
        ticketsSold={data.settlement?.tickets_sold ?? null}
        isManager={isManager}
        closed={closed}
        closedResult={(data.settlement?.result as unknown as SettlementResult) ?? null}
        canClose={canClose}
      />

      <section className="card flex flex-col gap-3" aria-label="Cestovné">
        <h2 className="h2">Cestovné – herci a manažér</h2>
        <p className="text-sm text-muted">
          km × spotreba / 100 × cena paliva + 0,10 € za km. Pri spoločnej jazde zadá km len vodič. Vypláca sa spolu s podielom.
        </p>
        {travelRows.length === 0 && <p className="text-sm text-muted">Nikto z hercov ani manažér nie je účastníkom.</p>}
        {travelRows.map((r) => <TravelRow key={r.userId} groupId={groupId} eventId={eventId} row={r} />)}
      </section>

      <section className="card flex flex-col gap-3" aria-label="Ostatné výdavky">
        <div className="flex items-baseline justify-between">
          <h2 className="h2">Ostatné výdavky</h2>
          <span className="font-semibold">{formatCents(expensesTotal)}</span>
        </div>
        <ExpenseList groupId={groupId} rows={expenseRows} isManager={isManager} locked={closed} />
        {!closed && (
          <ExpenseForm
            groupId={groupId}
            eventId={eventId}
            payers={isManager ? data.members.filter((m) => m.userId !== user.id).map((m) => ({ userId: m.userId, name: m.name })) : undefined}
          />
        )}
      </section>
    </div>
  );
}
