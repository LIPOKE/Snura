import Link from "next/link";
import { notFound } from "next/navigation";
import { formatCents, formatDate } from "@/lib/format";
import { getGroupContext, getMembers } from "@/lib/group";
import { EXPENSE_CATEGORY_LABEL } from "@/lib/labels";
import { CancelForm } from "./cancel-form";

export const metadata = { title: "Zrušiť podujatie" };

/** Zrušenie podujatia: manažér potvrdí už vzniknuté výdavky → idú do budgetu ako mínus (SPEC 4). */
export default async function CancelPage({ params }: { params: Promise<{ groupId: string; eventId: string }> }) {
  const { groupId, eventId } = await params;
  const { supabase, isManager } = await getGroupContext(groupId);
  if (!isManager) notFound();
  const [{ data: e }, { data: expenses }, members] = await Promise.all([
    supabase.from("events").select("id, title, starts_at, status").eq("id", eventId).eq("group_id", groupId).maybeSingle(),
    supabase.from("expenses").select("id, item, category, amount_cents, paid_by").eq("event_id", eventId).order("created_at"),
    getMembers(groupId),
  ]);
  if (!e) notFound();
  const nameOf = new Map(members.map((m) => [m.user_id, m.profiles?.full_name || m.profiles?.email || "Člen"]));
  const back = `/skupiny/${groupId}/podujatia/${eventId}`;

  if (e.status === "zrusene" || e.status === "vyuctovane") {
    return (
      <div className="flex flex-col gap-3">
        <p className="card">{e.status === "zrusene" ? "Podujatie je už zrušené." : "Vyúčtované podujatie sa nedá zrušiť. Najprv znova otvor vyúčtovanie."}</p>
        <Link href={back} className="btn-outline">Späť na podujatie</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="px-1">
        <h2 className="h2">Zrušiť podujatie</h2>
        <p className="mt-1 text-sm text-muted">{e.title} · {formatDate(e.starts_at)}</p>
      </div>
      <CancelForm
        groupId={groupId}
        eventId={eventId}
        expenses={(expenses ?? []).map((x) => ({
          id: x.id,
          label: `${x.item} · ${EXPENSE_CATEGORY_LABEL[x.category]}`,
          amount: formatCents(x.amount_cents),
          cents: x.amount_cents,
          paidBy: x.paid_by ? `uhradil/-a ${nameOf.get(x.paid_by) ?? "člen"} – preplatí sa mimo mesačného vyúčtovania` : "z budgetu skupiny",
        }))}
      />
      <Link href={back} className="btn-ghost">Späť bez zrušenia</Link>
    </div>
  );
}
