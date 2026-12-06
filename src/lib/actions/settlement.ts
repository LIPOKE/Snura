"use server";

import { generateEventDocuments } from "@/lib/documents";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/errors";
import { parseDecimal, parseEuroToCents } from "@/lib/money";
import { computeSettlement } from "@/lib/settlement";
import { loadSettlementData } from "@/lib/settlement-data";
import type { FormState } from "@/components/ui";
import type { Database } from "@/lib/database.types";

type Enums = Database["public"]["Enums"];
const COOPERATIONS: Enums["cooperation_type"][] = ["najom", "80_20", "70_30", "fixna"];
const CONTRACT: Enums["contract_status"][] = ["nepodpisana", "odoslana", "podpisana"];
const CATEGORIES: Enums["expense_category"][] = ["ubytovanie", "stravne", "doprava", "technika", "propagacia", "kancelaria", "ine"];

const eventPath = (groupId: string, eventId: string) => `/skupiny/${groupId}/podujatia/${eventId}`;
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim() || null;
const bool = (v: FormDataEntryValue | null) => (v === "ano" ? true : v === "nie" ? false : null);
const uuidOrNull = (v: FormDataEntryValue | null) => (/^[0-9a-f-]{36}$/.test(String(v ?? "")) ? String(v) : null);

function revalidateEvent(groupId: string, eventId: string) {
  revalidatePath(eventPath(groupId, eventId), "layout");
}

/** Detaily podujatia (miesto, partner, zmluva, účinkujúci) – len manažér (RLS). */
export async function saveEventDetails(groupId: string, eventId: string, _: FormState, form: FormData): Promise<FormState> {
  const contract = String(form.get("contract_status")) as Enums["contract_status"];
  if (!CONTRACT.includes(contract)) return { error: "Neplatný stav zmluvy." };
  const musicianUser = uuidOrNull(form.get("musician"));
  const guestUser = uuidOrNull(form.get("guest"));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .update({
      venue: str(form.get("venue")),
      partner: str(form.get("partner")),
      contact: str(form.get("contact")),
      contract_status: contract,
      tech_requirements_met: bool(form.get("tech")),
      external_sound: bool(form.get("sound")),
      musician_user_id: musicianUser,
      musician_name: musicianUser ? null : str(form.get("musician_name")),
      guest_user_id: guestUser,
      guest_name: guestUser ? null : str(form.get("guest_name")),
      production_user_id: uuidOrNull(form.get("production")),
    })
    .eq("id", eventId)
    .select("id");
  if (error) return { error: dbError(error) };
  if (!data?.length) return { error: "Detaily upravuje len manažér." };
  revalidateEvent(groupId, eventId);
  return { ok: "Detaily uložené." };
}

/** Spolupráca, predaj vstupeniek, honoráre, reklama – len manažér (RLS). */
export async function saveFinance(groupId: string, eventId: string, _: FormState, form: FormData): Promise<FormState> {
  const cooperation = String(form.get("cooperation")) as Enums["cooperation_type"];
  if (!COOPERATIONS.includes(cooperation)) return { error: "Vyberte spôsob spolupráce." };
  const seller = form.get("ticket_seller") === "oni" ? "oni" : "my";
  const amounts = {
    rent_or_fixed_cents: parseEuroToCents(form.get("rent_or_fixed")),
    musician_fee_cents: parseEuroToCents(form.get("musician_fee")),
    guest_fee_cents: parseEuroToCents(form.get("guest_fee")),
    production_fee_cents: parseEuroToCents(form.get("production_fee")),
    ads_cents: parseEuroToCents(form.get("ads")),
  };
  if (Object.values(amounts).some((v) => v === null)) return { error: "Sumy zadajte ako čísla, napr. 250 alebo 1 234,50." };
  if ((cooperation === "najom" || cooperation === "fixna") && !amounts.rent_or_fixed_cents)
    return { error: cooperation === "najom" ? "Zadajte výšku nájmu." : "Zadajte dohodnutú sumu." };

  const supabase = await createClient();
  const { error } = await supabase.from("event_finance").upsert({
    event_id: eventId,
    cooperation,
    ticket_seller: seller,
    // spoločný ticketing má zmysel len pri 80/20, 70/30 a keď predávame my (SPEC 6.2)
    ticketing_shared: seller === "my" && (cooperation === "80_20" || cooperation === "70_30") && form.get("ticketing_shared") === "on",
    ...(amounts as Record<keyof typeof amounts, number>),
  });
  if (error) return { error: dbError(error) };
  revalidateEvent(groupId, eventId);
  // hudobník/hosť s potvrdenou účasťou a honorárom → dokument (SPEC 7); chyba tu neblokuje uloženie
  let docs = "";
  try {
    const r = await generateEventDocuments(supabase, groupId, eventId);
    if (r.created) docs = ` Vytvorené dokumenty: ${r.created} (nájdeš ich v Na odoslanie).`;
  } catch (e) {
    console.error("generateEventDocuments", (e as Error).message);
  }
  return { ok: `Financie uložené.${docs}` };
}

/** Príjmy, predané vstupenky, ticketing – len manažér. */
export async function saveSettlementIncome(groupId: string, eventId: string, _: FormState, form: FormData): Promise<FormState> {
  const revenue = parseEuroToCents(form.get("revenue"));
  const ticketing = parseEuroToCents(form.get("ticketing"));
  const soldRaw = String(form.get("tickets_sold") ?? "").trim();
  const sold = soldRaw === "" ? null : Number(soldRaw);
  if (revenue === null || ticketing === null) return { error: "Sumy zadajte ako čísla, napr. 2 700 alebo 135,50." };
  if (sold !== null && (!Number.isInteger(sold) || sold < 0)) return { error: "Počet vstupeniek musí byť celé číslo." };

  const supabase = await createClient();
  const values = { tickets_sold: sold, revenue_cents: revenue, ticketing_cents: ticketing };
  const { data: existing } = await supabase.from("event_settlements").select("event_id").eq("event_id", eventId).maybeSingle();
  const { error } = existing
    ? await supabase.from("event_settlements").update(values).eq("event_id", eventId)
    : await supabase.from("event_settlements").insert({ event_id: eventId, ...values });
  if (error) return { error: dbError(error) };
  revalidateEvent(groupId, eventId);
  return { ok: "Príjmy uložené." };
}

/** Cestovné: herec/manažér za seba, manažér za ktoréhokoľvek herca (RLS + trigger). */
export async function saveTravel(groupId: string, eventId: string, userId: string, _: FormState, form: FormData): Promise<FormState> {
  const km = Number(String(form.get("km") ?? "").trim());
  const consumption = parseDecimal(form.get("consumption"));
  const fuel = parseEuroToCents(form.get("fuel_price"));
  if (!Number.isInteger(km) || km < 0) return { error: "Počet km musí byť celé číslo." };
  if (consumption === null || consumption > 50) return { error: "Zadajte spotrebu v l/100 km, napr. 6,5." };
  if (!fuel) return { error: "Zadajte cenu paliva za liter, napr. 1,55." };

  const supabase = await createClient();
  const { error } =
    km === 0
      ? await supabase.from("travel_claims").delete().eq("event_id", eventId).eq("user_id", userId)
      : await supabase
          .from("travel_claims")
          .upsert(
            { event_id: eventId, user_id: userId, km, consumption_l100: consumption, fuel_price_cents: fuel },
            { onConflict: "event_id,user_id" },
          );
  if (error) return { error: dbError(error) };
  revalidateEvent(groupId, eventId);
  return { ok: km === 0 ? "Cestovné odstránené." : "Cestovné uložené." };
}

/** Výdavok s bločkom. Bloček ide do súkromného úložiska {skupina}/{výdavok}/{súbor}. */
export async function addExpense(groupId: string, eventId: string | null, _: FormState, form: FormData): Promise<FormState> {
  const item = String(form.get("item") ?? "").trim();
  const category = String(form.get("category")) as Enums["expense_category"];
  const amount = parseEuroToCents(form.get("amount"));
  if (!item) return { error: "Zadajte, za čo je výdavok." };
  if (!CATEGORIES.includes(category)) return { error: "Vyberte kategóriu." };
  if (!amount) return { error: "Zadajte sumu, napr. 18,50." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Nie ste prihlásený." };
  const paidByRaw = String(form.get("paid_by") ?? "self");
  const paidBy = paidByRaw === "budget" ? null : paidByRaw === "self" ? user.id : uuidOrNull(paidByRaw);

  const file = form.get("receipt");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile && file.size > 10 * 1024 * 1024) return { error: "Bloček môže mať najviac 10 MB." };

  const { data: expense, error } = await supabase
    .from("expenses")
    .insert({ group_id: groupId, event_id: eventId, item, category, amount_cents: amount, paid_by: paidBy, created_by: user.id })
    .select("id")
    .single();
  if (error || !expense) return { error: dbError(error) };

  if (hasFile) {
    const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
    const path = `${groupId}/${expense.id}/blocek.${ext}`;
    const up = await supabase.storage.from("receipts").upload(path, file, { contentType: file.type, upsert: true });
    if (up.error) {
      revalidatePath(`/skupiny/${groupId}`, "layout");
      return { error: "Výdavok je uložený, ale bloček sa nepodarilo nahrať (povolené sú obrázky a PDF do 10 MB)." };
    }
    await supabase.from("expenses").update({ receipt_path: path }).eq("id", expense.id);
  }
  revalidatePath(`/skupiny/${groupId}`, "layout");
  return { ok: "Výdavok pridaný." };
}

export async function deleteExpense(groupId: string, expenseId: string): Promise<FormState> {
  const supabase = await createClient();
  const { data: row } = await supabase.from("expenses").select("receipt_path").eq("id", expenseId).maybeSingle();
  const { data, error } = await supabase.from("expenses").delete().eq("id", expenseId).select("id");
  if (error) return { error: dbError(error) };
  if (!data?.length) return { error: "Tento výdavok nemôžete zmazať." };
  if (row?.receipt_path) await supabase.storage.from("receipts").remove([row.receipt_path]);
  revalidatePath(`/skupiny/${groupId}`, "layout");
  return { ok: "Výdavok zmazaný." };
}

export async function setReimbursed(groupId: string, expenseId: string, reimbursed: boolean): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("expenses")
    .update({ reimbursed_at: reimbursed ? new Date().toISOString() : null })
    .eq("id", expenseId);
  if (error) return { error: dbError(error) };
  revalidatePath(`/skupiny/${groupId}`, "layout");
  return { ok: reimbursed ? "Označené ako preplatené." : "Preplatenie zrušené." };
}

/** Uzavretie: výpočet sa robí tu z údajov v DB (nie z prehliadača), DB overí oprávnenie a stav. */
export async function closeSettlement(groupId: string, eventId: string): Promise<FormState> {
  const supabase = await createClient();
  const data = await loadSettlementData(supabase, eventId);
  if (!data?.input) return { error: "Najprv vyplňte spôsob spolupráce v detaile podujatia." };
  if (!data.settlement) return { error: "Najprv zadajte príjmy podujatia." };
  const result = computeSettlement(data.input);
  const { error } = await supabase.rpc("close_settlement", {
    p_event: eventId,
    p_result: JSON.parse(JSON.stringify({ ...result, input: data.input })),
    p_payouts: result.payouts,
    p_remainder_cents: result.remainderCents,
  });
  if (error) return { error: dbError(error) };
  revalidateEvent(groupId, eventId);
  return { ok: "Vyúčtovanie je uzavreté." };
}

export async function reopenSettlement(groupId: string, eventId: string): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("reopen_settlement", { p_event: eventId });
  if (error) return { error: dbError(error) };
  revalidateEvent(groupId, eventId);
  return { ok: "Vyúčtovanie je znova otvorené." };
}

/** Predvolené honoráre člena (produkcia/hudobník/hosť) – manažér. */
export async function saveDefaultFees(groupId: string, userId: string, _: FormState, form: FormData): Promise<FormState> {
  const values = {
    default_fee_production_cents: parseEuroToCents(form.get("fee_production")),
    default_fee_musician_cents: parseEuroToCents(form.get("fee_musician")),
    default_fee_guest_cents: parseEuroToCents(form.get("fee_guest")),
  };
  if (Object.values(values).some((v) => v === null)) return { error: "Sumy zadajte ako čísla, napr. 200." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("group_members")
    .update({
      default_fee_production_cents: values.default_fee_production_cents || null,
      default_fee_musician_cents: values.default_fee_musician_cents || null,
      default_fee_guest_cents: values.default_fee_guest_cents || null,
    })
    .eq("group_id", groupId)
    .eq("user_id", userId)
    .select("user_id");
  if (error) return { error: dbError(error) };
  if (!data?.length) return { error: "Honoráre nastavuje len manažér." };
  revalidatePath(`/skupiny/${groupId}`, "layout");
  return { ok: "Predvolené honoráre uložené." };
}
