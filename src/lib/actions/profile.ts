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
