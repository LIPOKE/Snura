"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/errors";
import type { FormState } from "@/components/ui";

const opt = (max: number) => z.string().trim().max(max).transform((v) => v || null);

const schema = z.object({
  full_name: z.string().trim().min(2, "Zadajte meno a priezvisko.").max(120),
  phone: opt(40),
  birth_date: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")]).transform((v) => v || null),
  address: opt(300),
  iban: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s+/g, "").toUpperCase())
    .refine((v) => v === "" || /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v), "IBAN nemá správny tvar.")
    .transform((v) => v || null),
  settlement_type: z.enum(["zmluva", "faktura"]),
  business_name: opt(200),
  ico: opt(20),
  dic: opt(20),
  vehicle_consumption_l100: z
    .string()
    .trim()
    .transform((v) => v.replace(",", "."))
    .refine((v) => v === "" || (!isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 50), "Spotreba musí byť číslo 0–50.")
    .transform((v) => (v === "" ? null : Number(v))),
  license_plate: opt(20),
});

/** Profil: vlastný, alebo (manažér) člena svojej skupiny – oprávnenie vynúti RLS. */
export async function saveProfile(userId: string, _: FormState, form: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { full_name, phone, ...priv } = parsed.data;

  const supabase = await createClient();
  const pub = await supabase.from("profiles").update({ full_name, phone }).eq("id", userId).select("id");
  if (pub.error) return { error: dbError(pub.error) };
  if (!pub.data?.length) return { error: "Na úpravu tohto profilu nemáte oprávnenie." };

  const { error } = await supabase.from("profiles_private").update(priv).eq("user_id", userId);
  if (error) return { error: dbError(error) };
  revalidatePath("/", "layout");
  return { ok: "Profil uložený." };
}

const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** Nový tajný odkaz na odber kalendára; starý prestane fungovať. Odkaz sa ukáže len raz. */
export async function rotateCalendarFeed(): Promise<FormState> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rotate_calendar_feed");
  if (error || !data) return { error: dbError(error) };
  revalidatePath("/profil");
  const url = `${siteUrl()}/api/kalendar/${data}.ics`;
  return { ok: "Odkaz vytvorený. Skopíruj si ho teraz – znova sa nezobrazí.", data: { url, webcal: url.replace(/^https?:/, "webcal:") } };
}

export async function deleteCalendarFeed(): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_calendar_feed");
  if (error) return { error: dbError(error) };
  revalidatePath("/profil");
  return { ok: "Odber kalendára je zrušený." };
}

/** Uloží push odber tohto zariadenia (kľúče z PushSubscription.toJSON()). */
export async function savePushSubscription(sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }, userAgent: string): Promise<FormState> {
  if (!sub.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) return { error: "Neplatný odber notifikácií." };
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({
    endpoint: sub.endpoint,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
    user_agent: userAgent.slice(0, 200),
  });
  if (error) return { error: dbError(error) };
  return { ok: "Notifikácie na tomto zariadení sú zapnuté." };
}

export async function deletePushSubscription(endpoint: string): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) return { error: dbError(error) };
  return { ok: "Notifikácie na tomto zariadení sú vypnuté." };
}

/** Označí všetky moje upozornenia ako prečítané. */
export async function markNotificationsRead(): Promise<void> {
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  revalidatePath("/", "layout");
}
