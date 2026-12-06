"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/ui";
import { inspectTemplate, CONTRACT_TAGS } from "@/lib/contract";
import { generateEventDocuments, generateMonthDocuments, type GenerateResult } from "@/lib/documents";
import { dbError } from "@/lib/errors";
import { parseEuroToCents } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

const MONTH = /^\d{4}-\d{2}$/;
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function summary(r: GenerateResult, prefix: string): FormState {
  const skipped = r.skipped.map((s) => `${s.name}: ${s.reason}`).join("; ");
  const created = r.created === 0 ? "Žiadne nové dokumenty." : `Vytvorené dokumenty: ${r.created}.`;
  return { ok: `${prefix}${created}${skipped ? ` Nevytvorené – ${skipped}.` : ""}` };
}

/** Zrušenie podujatia; vybrané výdavky sa zapíšu do budgetu ako mínus (SPEC 4). */
export async function cancelEventWithCosts(groupId: string, eventId: string, _: FormState, form: FormData): Promise<FormState> {
  const ids = form.getAll("expense").map(String).filter((v) => /^[0-9a-f-]{36}$/.test(v));
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_event", { p_event: eventId, p_expense_ids: ids });
  if (error) return { error: dbError(error) };
  revalidatePath("/", "layout");
  redirect(`/skupiny/${groupId}/podujatia/${eventId}`);
}

export async function closeMonth(groupId: string, month: string): Promise<FormState> {
  if (!MONTH.test(month)) return { error: "Neplatný mesiac." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("close_month", { p_group: groupId, p_month: `${month}-01` });
  if (error) return { error: dbError(error) };
  revalidatePath(`/skupiny/${groupId}`, "layout");
  try {
    return summary(await generateMonthDocuments(supabase, groupId, month), "Mesiac je uzavretý. ");
  } catch (e) {
    console.error("generateMonthDocuments", (e as Error).message);
    return { ok: "Mesiac je uzavretý, ale dokumenty sa nepodarilo vytvoriť. Skús „Vytvoriť chýbajúce dokumenty“." };
  }
}

export async function createMissingMonthDocuments(groupId: string, month: string): Promise<FormState> {
  if (!MONTH.test(month)) return { error: "Neplatný mesiac." };
  const supabase = await createClient();
  const { data: closed } = await supabase.from("monthly_settlements").select("month").eq("group_id", groupId).eq("month", `${month}-01`).maybeSingle();
  if (!closed) return { error: "Dokumenty sa vytvárajú až po uzavretí mesiaca." };
  try {
    const r = await generateMonthDocuments(supabase, groupId, month);
    revalidatePath(`/skupiny/${groupId}`, "layout");
    return summary(r, "");
  } catch (e) {
    return { error: dbError(e as { message: string; code?: string }) };
  }
}

export async function reopenMonth(groupId: string, month: string): Promise<FormState> {
  if (!MONTH.test(month)) return { error: "Neplatný mesiac." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reopen_month", { p_group: groupId, p_month: `${month}-01` });
  if (error) return { error: dbError(error) };
  revalidatePath(`/skupiny/${groupId}`, "layout");
  return { ok: "Mesiac je znova otvorený. Mesačné dokumenty sa zrušili." };
}

export async function createEventDocuments(groupId: string, eventId: string): Promise<FormState> {
  const supabase = await createClient();
  try {
    const r = await generateEventDocuments(supabase, groupId, eventId);
    revalidatePath(`/skupiny/${groupId}`, "layout");
    return summary(r, "");
  } catch (e) {
    return { error: dbError(e as { message: string; code?: string }) };
  }
}

/** Nahratie novej verzie predlohy zmluvy (.docx) so značkami. */
export async function uploadTemplate(groupId: string, _: FormState, form: FormData): Promise<FormState> {
  const file = form.get("template");
  if (!(file instanceof File) || file.size === 0) return { error: "Vyber súbor .docx." };
  if (!file.name.toLowerCase().endsWith(".docx")) return { error: "Predloha musí byť vo formáte .docx (Word)." };
  if (file.size > 10 * 1024 * 1024) return { error: "Súbor je väčší ako 10 MB." };
  const buf = Buffer.from(await file.arrayBuffer());
  const check = inspectTemplate(buf);
  if (check.errors.length) return { error: `Predlohu sa nepodarilo načítať: ${check.errors.join("; ")}` };
  if (check.unknown.length) return { error: `Neznáme značky: ${check.unknown.map((t) => `{${t}}`).join(", ")}. Oprav ich podľa zoznamu nižšie.` };
  if (!check.tags.includes("meno")) return { error: "V predlohe chýba aspoň značka {meno}." };

  const supabase = await createClient();
  const { data: row, error } = await supabase.from("contract_templates").insert({ group_id: groupId, file_name: file.name.slice(0, 200), version: 0 }).select("id, version").single();
  if (error || !row) return { error: dbError(error) };
  const path = `${groupId}/${row.id}.docx`;
  const up = await supabase.storage.from("templates").upload(path, buf, { contentType: DOCX });
  if (up.error) return { error: "Súbor sa nepodarilo nahrať." };
  await supabase.from("contract_templates").update({ storage_path: path }).eq("id", row.id);
  revalidatePath(`/skupiny/${groupId}/peniaze`, "layout");
  const unused = Object.keys(CONTRACT_TAGS).filter((t) => !check.tags.includes(t) && t !== "polozky");
  return { ok: `Predloha verzia ${row.version} je nahraná. Použité značky: ${check.tags.length}.${unused.length ? ` Nepoužité: ${unused.length}.` : ""}` };
}

export async function saveBilling(groupId: string, _: FormState, form: FormData): Promise<FormState> {
  const v = (k: string, max: number) => String(form.get(k) ?? "").trim().slice(0, max) || null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("groups")
    .update({
      billing_name: v("billing_name", 200),
      billing_address: v("billing_address", 300),
      billing_ico: v("billing_ico", 20),
      billing_dic: v("billing_dic", 20),
      billing_signatory: v("billing_signatory", 120),
    })
    .eq("id", groupId)
    .select("id");
  if (error) return { error: dbError(error) };
  if (!data?.length) return { error: "Údaje mení len manažér." };
  revalidatePath(`/skupiny/${groupId}/peniaze`, "layout");
  return { ok: "Údaje objednávateľa uložené." };
}

/** Ručný pohyb v budgete: výdavok (mínus) alebo počiatočný stav / prenos. */
export async function addBudgetEntry(groupId: string, _: FormState, form: FormData): Promise<FormState> {
  const type = form.get("type") === "prenos" ? "prenos" : "vydavok";
  const amount = parseEuroToCents(form.get("amount"));
  const date = String(form.get("date") ?? "");
  const description = String(form.get("description") ?? "").trim().slice(0, 300);
  if (amount === null || amount === 0) return { error: "Zadaj sumu, napr. 120,50." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Zadaj dátum." };
  if (type === "vydavok" && !description) return { error: "Napíš, za čo bol výdavok." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase.from("budget_ledger").insert({
    group_id: groupId,
    type,
    entry_date: date,
    amount_cents: type === "vydavok" ? -Math.abs(amount) : amount,
    description: description || (type === "prenos" ? "Počiatočný stav" : null),
    created_by: auth.user?.id,
  });
  if (error) return { error: dbError(error) };
  revalidatePath(`/skupiny/${groupId}/peniaze`, "layout");
  return { ok: "Zapísané do budgetu." };
}

export async function deleteBudgetEntry(groupId: string, id: string): Promise<FormState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("budget_ledger").delete().eq("id", id).eq("group_id", groupId).select("id");
  if (error) return { error: dbError(error) };
  if (!data?.length) return { error: "Zmazať sa dá len ručný zápis." };
  revalidatePath(`/skupiny/${groupId}/peniaze`, "layout");
  return { ok: "Zápis zmazaný." };
}

export async function markOutboxSent(groupId: string, id: string, sent: boolean): Promise<FormState> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("outbox")
    .update({ sent_at: sent ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("group_id", groupId)
    .select("id");
  if (error) return { error: dbError(error) };
  if (!data?.length) return { error: "E-mail sa nenašiel." };
  revalidatePath("/", "layout");
  return { ok: sent ? "Označené ako odoslané." : "Vrátené medzi neodoslané." };
}
