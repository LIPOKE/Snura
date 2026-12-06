import Link from "next/link";
import { notFound } from "next/navigation";
import { DateBadge } from "@/components/date-badge";
import { RespondButtons } from "@/components/respond-buttons";
import { ConflictNote } from "@/components/conflict-note";
import { groupConflicts, myConflicts } from "@/lib/conflict-data";
import { conflictText, eventEnd, type Busy } from "@/lib/conflicts";
import { dayKey } from "@/lib/time";
import { StatusChip } from "@/components/status-chip";
import { formatDate, formatRange, formatShortDate, formatTime } from "@/lib/format";
import { getGroupContext } from "@/lib/group";
import { PARTICIPANT_STATUS_LABEL } from "@/lib/roles";
import { CONTRACT_LABEL, yesNo } from "@/lib/labels";
import { formatCents } from "@/lib/format";
import { COOPERATION_LABEL } from "@/lib/settlement";
import { saveFinance } from "@/lib/actions/settlement";
import { FinanceForm } from "@/components/event/finance-form";
import { ExpenseForm, ExpenseList } from "@/components/event/expenses";
import { toExpenseRows } from "@/lib/expense-rows";
import { getMembers } from "@/lib/group";
import { DocumentLinks } from "@/components/documents";
import { signedDocuments } from "@/lib/document-rows";
import { EventDocsButton } from "./event-docs";

export default async function EventDetail({ params }: { params: Promise<{ groupId: string; eventId: string }> }) {
  const { groupId, eventId } = await params;
  const { supabase, user, isManager, level } = await getGroupContext(groupId);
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

  const members = await getMembers(groupId);
  const nameOfMember = new Map(members.map((m) => [m.user_id, m.profiles?.full_name || m.profiles?.email || "Člen"]));
  const person = (uid: string | null, free: string | null) => (uid ? (nameOfMember.get(uid) ?? "člen") : free) || "—";

  const [{ data: finance }, { data: myFee }, { data: settlement }, { data: myExpenses }, { data: fees }] = await Promise.all([
    level >= 2 ? supabase.from("event_finance").select("*").eq("event_id", e.id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.rpc("my_event_fee", { p_event: e.id }),
    level >= 2 ? supabase.from("event_settlements").select("closed_at, revenue_cents").eq("event_id", e.id).maybeSingle() : Promise.resolve({ data: null }),
    level < 2
      ? supabase.from("expenses").select("id, item, category, amount_cents, paid_by, receipt_path, reimbursed_at, created_by").eq("event_id", e.id).order("created_at")
      : Promise.resolve({ data: null }),
    isManager ? supabase.rpc("member_fees", { p_group: groupId }) : Promise.resolve({ data: null }),
  ]);
  const feeOf = (uid: string | null, key: "default_fee_musician_cents" | "default_fee_guest_cents" | "default_fee_production_cents") =>
    (uid && fees?.find((f) => f.user_id === uid)?.[key]) || 0;
  const { data: eventDocRows } = await supabase
    .from("documents")
    .select("id, user_id, type, role, status, file_name, storage_path, total_cents, created_at")
    .eq("event_id", e.id)
    .eq("status", "vytvoreny")
    .order("created_at");
  const eventDocs = await signedDocuments(supabase, eventDocRows ?? [], nameOfMember);
  const hasFeePeople = Boolean(e.musician_user_id || e.guest_user_id);
  const ownExpenseRows = myExpenses ? await toExpenseRows(supabase, myExpenses, nameOfMember, user.id, false) : [];

  // Kolízie termínu: manažér vidí účastníkov (cudzie len čas), člen svoje vlastné aktivity a podujatia.
  const checkTime = e.status === "navrh" || e.status === "potvrdene" || e.status === "zazmluvnene";
  const evEnd = eventEnd(e.starts_at, e.ends_at);
  const refDay = dayKey(e.starts_at);
  const [groupClash, myClash] = checkTime
    ? await Promise.all([
        isManager ? groupConflicts(supabase, groupId, e.starts_at, evEnd, e.id) : Promise.resolve(new Map<string, Busy[]>()),
        me && me.status !== "odmietol" ? myConflicts(supabase, user.id, e.starts_at, evEnd, e.id) : Promise.resolve([] as Busy[]),
      ])
    : [new Map<string, Busy[]>(), [] as Busy[]];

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
        <ConflictNote title="V tomto čase máš:" label="Tvoje kolízie" lines={myClash.map((b) => conflictText(b, refDay))} />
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
              {p.status !== "odmietol" && (groupClash.get(p.user_id)?.length ?? 0) > 0 && (
                <p className="text-sm text-ziarovka-ink" data-testid={`clash-${p.user_id}`}>
                  ⚠ {groupClash.get(p.user_id)!.map((b) => conflictText(b, refDay)).join(", ")}
                </p>
              )}
              {isManager && open && p.user_id !== user.id && (
                <RespondButtons eventId={e.id} userId={p.user_id} current={p.status} forName={name} compact />
              )}
            </div>
          );
        })}
      </section>

      <section className="card flex flex-col gap-3" aria-label="Detaily podujatia">
        <h3 className="h2">Detaily</h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted">Miesto</dt><dd>{e.venue || "—"}</dd>
          <dt className="text-muted">Partner</dt><dd>{e.partner || "—"}</dd>
          <dt className="text-muted">Kontakt</dt><dd className="break-words">{e.contact || "—"}</dd>
          <dt className="text-muted">Zmluva</dt><dd>{CONTRACT_LABEL[e.contract_status]}</dd>
          <dt className="text-muted">Technika</dt><dd>{yesNo(e.tech_requirements_met, "Splnené", "Nesplnené")}</dd>
          <dt className="text-muted">Nazvučenie</dt><dd>{yesNo(e.external_sound, "Externé", "Vlastné")}</dd>
          <dt className="text-muted">Hudobník</dt><dd>{person(e.musician_user_id, e.musician_name)}</dd>
          <dt className="text-muted">Hosť</dt><dd>{person(e.guest_user_id, e.guest_name)}</dd>
          <dt className="text-muted">Produkcia</dt><dd>{person(e.production_user_id, null)}</dd>
        </dl>
      </section>

      {(myFee ?? []).map((f) => (
        <p key={f.role} className="card flex items-center justify-between">
          <span>Tvoj honorár ({f.role})</span>
          <strong data-testid="my-fee">{f.fee_cents ? formatCents(f.fee_cents) : "zatiaľ nezadaný"}</strong>
        </p>
      ))}

      {isManager && e.status !== "zrusene" && !settlement?.closed_at && (
        <FinanceForm
          action={saveFinance.bind(null, groupId, e.id)}
          defaults={{
            cooperation: finance?.cooperation ?? null,
            rent_or_fixed_cents: finance?.rent_or_fixed_cents ?? 0,
            ticket_seller: finance?.ticket_seller ?? "my",
            ticketing_shared: finance?.ticketing_shared ?? false,
            musician_fee_cents: finance?.musician_fee_cents ?? feeOf(e.musician_user_id, "default_fee_musician_cents"),
            guest_fee_cents: finance?.guest_fee_cents ?? feeOf(e.guest_user_id, "default_fee_guest_cents"),
            production_fee_cents: finance?.production_fee_cents ?? feeOf(e.production_user_id, "default_fee_production_cents"),
            ads_cents: finance?.ads_cents ?? 0,
          }}
          people={{
            musician: e.musician_user_id || e.musician_name ? person(e.musician_user_id, e.musician_name) : undefined,
            guest: e.guest_user_id || e.guest_name ? person(e.guest_user_id, e.guest_name) : undefined,
            production: e.production_user_id ? person(e.production_user_id, null) : undefined,
          }}
        />
      )}
      {!isManager && level >= 2 && finance && (
        <section className="card flex flex-col gap-2 text-sm" aria-label="Spolupráca">
          <h3 className="h2">Spolupráca a honoráre</h3>
          <p>{finance.cooperation ? COOPERATION_LABEL[finance.cooperation] : "—"} · predaj: {finance.ticket_seller === "my" ? "my" : "spoluorganizátor"}</p>
          <p className="text-muted">
            Hudobník {formatCents(finance.musician_fee_cents)} · hosť {formatCents(finance.guest_fee_cents)} · produkcia {formatCents(finance.production_fee_cents)} · reklama {formatCents(finance.ads_cents)}
          </p>
        </section>
      )}

      {level >= 2 && e.status !== "zrusene" && (
        <Link href={`/skupiny/${groupId}/podujatia/${e.id}/vyuctovanie`} className="btn-accent">
          {settlement?.closed_at ? "Vyúčtovanie (uzavreté)" : "Vyúčtovanie, cestovné a výdavky"}
        </Link>
      )}

      {(eventDocs.length > 0 || (isManager && hasFeePeople && e.status !== "zrusene")) && (
        <section className="flex flex-col gap-2" aria-label="Dokumenty k podujatiu">
          <h3 className="h2 px-1">Dokumenty k podujatiu</h3>
          {isManager && eventDocs.length === 0 && (
            <p className="px-1 text-sm text-muted">
              Hudobník a hosť dostanú zmluvu alebo podklad k faktúre, keď potvrdia účasť a je vyplnený ich honorár.
            </p>
          )}
          {eventDocs.length > 0 && <DocumentLinks rows={eventDocs} showName={isManager} />}
          {isManager && e.status !== "zrusene" && <EventDocsButton groupId={groupId} eventId={e.id} />}
        </section>
      )}

      {level < 2 && e.status !== "zrusene" && (
        <section className="card flex flex-col gap-3" aria-label="Moje výdavky">
          <h3 className="h2">Moje výdavky k podujatiu</h3>
          <ExpenseList groupId={groupId} rows={ownExpenseRows} isManager={false} locked={false} />
          <ExpenseForm groupId={groupId} eventId={e.id} />
        </section>
      )}

      {isManager && e.status !== "zrusene" && (
        <div className="grid grid-cols-2 gap-2.5">
          <Link href={`/skupiny/${groupId}/podujatia/${e.id}/upravit`} className="btn-outline">
            Upraviť
          </Link>
          {e.status !== "vyuctovane" && (
            <Link href={`/skupiny/${groupId}/podujatia/${e.id}/zrusit`} className="btn-outline text-chyba">
              Zrušiť podujatie
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
