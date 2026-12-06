import "server-only";
/**
 * Vytváranie dokumentov (SPEC 7): zmluvy z predlohy (.docx) a podklady k faktúram (PDF)
 * + pripravené e-maily do „Na odoslanie“. Beží s oprávneniami prihláseného manažéra (RLS);
 * osobné údaje sa čítajú cez get_member_private(), ktorá zapisuje audit.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { renderContract, type ContractData } from "./contract";
import { formatCents, formatShortDate, monthLabel } from "./format";
import { renderInvoicePdf } from "./invoice-pdf";
import { composeMail } from "./mail";
import { eventFeeDocs, eventPlace, monthlyStatements, slug, type DocItem, type FeeRole } from "./monthly";
import { ROLE_LABEL, type MemberRole } from "./roles";
import { dayKey } from "./time";

type DB = SupabaseClient<Database>;
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type GenerateResult = { created: number; skipped: { name: string; reason: string }[] };

type Target = {
  userId: string;
  role: "mesacne" | FeeRole;
  items: DocItem[];
  totalCents: number;
  periodLabel: string; // „október 2026“ / „podujatie … (12. 10. 2026)“
  period: string | null; // YYYY-MM-01
  eventId: string | null;
};

async function loadContext(db: DB, groupId: string) {
  const [{ data: group }, { data: members }, { data: template }, { data: me }] = await Promise.all([
    db.from("groups").select("name, billing_name, billing_address, billing_ico, billing_dic, billing_signatory").eq("id", groupId).single(),
    db.from("group_members").select("user_id, roles, profiles(full_name, email, phone)").eq("group_id", groupId),
    db.from("contract_templates").select("id, storage_path").eq("group_id", groupId).order("version", { ascending: false }).limit(1).maybeSingle(),
    db.auth.getUser(),
  ]);
  if (!group) throw new Error("Skupina sa nenašla.");
  let templateBuf: Buffer | null = null;
  if (template?.storage_path) {
    const { data } = await db.storage.from("templates").download(template.storage_path);
    if (data) templateBuf = Buffer.from(await data.arrayBuffer());
  }
  const managerName = members?.find((m) => m.user_id === me.user?.id)?.profiles?.full_name ?? "manažér";
  return { group, members: members ?? [], template: template && templateBuf ? { id: template.id, buf: templateBuf } : null, managerName };
}

async function createDocuments(db: DB, groupId: string, targets: Target[]): Promise<GenerateResult> {
  const ctx = await loadContext(db, groupId);
  const result: GenerateResult = { created: 0, skipped: [] };
  const issued = formatShortDate(new Date().toISOString());

  for (const t of targets) {
    const member = ctx.members.find((m) => m.user_id === t.userId);
    const name = member?.profiles?.full_name || member?.profiles?.email || "Člen";
    if (!member?.profiles?.email) {
      result.skipped.push({ name, reason: "nie je členom skupiny" });
      continue;
    }
    // už existuje platný dokument?
    let q = db.from("documents").select("id, total_cents").eq("group_id", groupId).eq("user_id", t.userId).eq("role", t.role).eq("status", "vytvoreny");
    q = t.period ? q.eq("period", t.period) : q.eq("event_id", t.eventId!);
    const existing = (await q).data?.[0];
    if (existing && (t.period || existing.total_cents === t.totalCents)) continue;
    if (existing) {
      // honorár k podujatiu sa zmenil → starý dokument a neodoslaný e-mail sa zrušia
      await db.from("documents").update({ status: "zruseny" }).eq("id", existing.id);
      await db.from("outbox").update({ cancelled_at: new Date().toISOString() }).contains("document_ids", [existing.id]).is("sent_at", null).is("cancelled_at", null);
    }

    const { data: privRows, error: privErr } = await db.rpc("get_member_private", { p_user: t.userId, p_group: groupId });
    if (privErr) throw privErr;
    const priv = privRows?.[0] ?? null;
    const type = priv?.settlement_type === "faktura" ? "podklad_faktura" : "zmluva";
    if (type === "zmluva" && !ctx.template) {
      result.skipped.push({ name, reason: "chýba predloha zmluvy" });
      continue;
    }

    const roleLabel =
      t.role === "mesacne"
        ? (member.roles as MemberRole[]).filter((r) => r === "herec" || r === "manazer" || r === "produkcia").map((r) => ROLE_LABEL[r]).join(", ")
        : t.role === "hudobnik" ? "hudobník" : "hosť";
    const items = t.items.map((i) => ({ datum: formatShortDate(i.date), podujatie: i.title, miesto: i.place, odmena: formatCents(i.amountCents) }));
    const total = formatCents(t.totalCents);
    const customerName = ctx.group.billing_name || ctx.group.name;

    let bytes: Uint8Array;
    let fileName: string;
    const base = `${t.period ? t.period.slice(0, 7) : slug(t.items[0]?.title ?? "podujatie")}-${slug(name)}`;
    if (type === "zmluva") {
      const data: ContractData = {
        meno: name,
        adresa: priv?.address ?? "",
        datum_narodenia: priv?.birth_date ? formatShortDate(`${priv.birth_date}T12:00:00Z`) : "",
        iban: priv?.iban ?? "",
        obchodne_meno: priv?.business_name ?? "",
        ico: priv?.ico ?? "",
        dic: priv?.dic ?? "",
        email: member.profiles.email,
        telefon: member.profiles.phone ?? "",
        uloha: roleLabel,
        objednavatel: customerName,
        objednavatel_adresa: ctx.group.billing_address ?? "",
        objednavatel_ico: ctx.group.billing_ico ?? "",
        objednavatel_dic: ctx.group.billing_dic ?? "",
        objednavatel_zastupca: ctx.group.billing_signatory ?? ctx.managerName,
        skupina: ctx.group.name,
        obdobie: t.periodLabel,
        datum_vystavenia: issued,
        suma_spolu: total,
        polozky: items,
      };
      try {
        bytes = renderContract(ctx.template!.buf, data);
      } catch {
        result.skipped.push({ name, reason: "predlohu sa nepodarilo vyplniť – skontroluj značky" });
        continue;
      }
      fileName = `zmluva-${base}.docx`;
    } else {
      bytes = await renderInvoicePdf({
        title: `Podklad k faktúre – ${t.periodLabel}`,
        supplier: {
          name: priv?.business_name || name,
          lines: [priv?.address, priv?.ico && `IČO ${priv.ico}`, priv?.dic && `DIČ ${priv.dic}`].filter((x): x is string => Boolean(x)),
        },
        customer: {
          name: customerName,
          lines: [ctx.group.billing_address, ctx.group.billing_ico && `IČO ${ctx.group.billing_ico}`, ctx.group.billing_dic && `DIČ ${ctx.group.billing_dic}`].filter((x): x is string => Boolean(x)),
        },
        iban: priv?.iban ?? null,
        items: items.map((i) => ({ date: i.datum, label: `${roleLabel} – ${i.podujatie}${i.miesto ? `, ${i.miesto}` : ""}`, amount: i.odmena })),
        total,
        note: "Faktúru vystavuje dodávateľ. Suma za podujatie je jedna položka (podiel a cestovné sa nerozpisujú).",
        issued,
      });
      fileName = `podklad-faktura-${base}.pdf`;
    }

    const { data: doc, error: docErr } = await db
      .from("documents")
      .insert({
        group_id: groupId,
        user_id: t.userId,
        type,
        role: t.role,
        period: t.period,
        event_id: t.eventId,
        template_id: type === "zmluva" ? ctx.template!.id : null,
        items,
        total_cents: t.totalCents,
        file_name: fileName,
      })
      .select("id")
      .single();
    if (docErr || !doc) throw docErr ?? new Error("Dokument sa nepodarilo uložiť.");
    const path = `${groupId}/${doc.id}/${fileName}`;
    const up = await db.storage.from("documents").upload(path, bytes, { contentType: type === "zmluva" ? DOCX : "application/pdf" });
    if (up.error) throw up.error;
    await db.from("documents").update({ storage_path: path }).eq("id", doc.id);

    const mail = composeMail({
      firstName: name.split(" ")[0],
      groupName: ctx.group.name,
      documentType: type,
      periodLabel: t.periodLabel,
      total,
      managerName: ctx.managerName,
    });
    await db.from("outbox").insert({ group_id: groupId, user_id: t.userId, to_email: member.profiles.email, subject: mail.subject, body: mail.body, document_ids: [doc.id] });
    result.created++;
  }
  return result;
}

/** Mesačné dokumenty pre herca, manažéra a produkciu (len vyúčtované podujatia mesiaca). */
export async function generateMonthDocuments(db: DB, groupId: string, monthKey: string): Promise<GenerateResult> {
  const { events, payouts } = await loadMonth(db, groupId, monthKey);
  const statements = monthlyStatements(events, payouts);
  const result = await createDocuments(
    db,
    groupId,
    statements.map((s) => ({ userId: s.userId, role: "mesacne", items: s.items, totalCents: s.totalCents, periodLabel: monthLabel(monthKey), period: `${monthKey}-01`, eventId: null })),
  );
  // poistka: chýbajúce dokumenty hudobníkom a hosťom z podujatí mesiaca
  for (const e of events.filter((x) => x.status !== "zrusene")) {
    const r = await generateEventDocuments(db, groupId, e.id);
    result.created += r.created;
    result.skipped.push(...r.skipped);
  }
  return result;
}

/** Dokumenty k podujatiu pre hudobníka a hosťa (potvrdená účasť + vyplnený honorár). */
export async function generateEventDocuments(db: DB, groupId: string, eventId: string): Promise<GenerateResult> {
  const { data: e } = await db
    .from("events")
    .select("id, title, starts_at, city, venue, status, musician_user_id, guest_user_id, event_participants(user_id, status)")
    .eq("id", eventId)
    .eq("group_id", groupId)
    .single();
  if (!e) return { created: 0, skipped: [] };
  const { data: f } = await db.from("event_finance").select("musician_fee_cents, guest_fee_cents").eq("event_id", eventId).maybeSingle();
  const confirmed = (e.event_participants ?? []).filter((p) => p.status === "potvrdil").map((p) => p.user_id);
  const docs = eventFeeDocs(
    { musicianUserId: e.musician_user_id, guestUserId: e.guest_user_id, status: e.status },
    f ? { musicianFeeCents: f.musician_fee_cents, guestFeeCents: f.guest_fee_cents } : null,
    confirmed,
  );
  const item = (amountCents: number): DocItem => ({ eventId: e.id, date: e.starts_at, title: e.title, place: eventPlace(e), amountCents });
  return createDocuments(
    db,
    groupId,
    docs.map((d) => ({
      userId: d.userId,
      role: d.role,
      items: [item(d.amountCents)],
      totalCents: d.amountCents,
      periodLabel: `podujatie ${e.title} (${formatShortDate(e.starts_at)})`,
      period: null,
      eventId: e.id,
    })),
  );
}

/** Podujatia, výplaty a honoráre produkcie za mesiac (slovenský čas). */
export async function loadMonth(db: DB, groupId: string, monthKey: string) {
  const [y, m] = monthKey.split("-").map(Number);
  const from = new Date(Date.UTC(y, m - 1, 1) - 3 * 3_600_000).toISOString(); // rezerva na časové pásmo
  const to = new Date(Date.UTC(y, m, 1) + 3 * 3_600_000).toISOString();
  const { data: rows } = await db
    .from("events")
    .select("id, title, starts_at, city, venue, status, production_user_id, event_finance(production_fee_cents)")
    .eq("group_id", groupId)
    .gte("starts_at", from)
    .lt("starts_at", to)
    .order("starts_at");
  const events = (rows ?? [])
    .filter((r) => dayKey(r.starts_at).slice(0, 7) === monthKey)
    .map((r) => ({
      id: r.id,
      title: r.title,
      startsAt: r.starts_at,
      city: r.city,
      venue: r.venue,
      status: r.status,
      productionUserId: r.production_user_id,
      productionFeeCents: (Array.isArray(r.event_finance) ? r.event_finance[0] : r.event_finance)?.production_fee_cents ?? 0,
    }));
  const ids = events.map((e) => e.id);
  const { data: p } = ids.length
    ? await db.from("event_payouts").select("event_id, user_id, payout_cents").in("event_id", ids)
    : { data: [] as { event_id: string; user_id: string; payout_cents: number }[] };
  const payouts = (p ?? []).map((x) => ({ eventId: x.event_id, userId: x.user_id, payoutCents: x.payout_cents }));
  return { events, payouts };
}
