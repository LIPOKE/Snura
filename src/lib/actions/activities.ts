"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/errors";
import { localInputToIso } from "@/lib/time";
import type { FormState } from "@/components/ui";

const schema = z.object({
  title: z.string().trim().min(1, "Zadajte názov.").max(200),
  starts_at: z.string().min(1, "Zadajte začiatok."),
  ends_at: z.string().min(1, "Zadajte koniec."),
  note: z.string().trim().max(2000).default(""),
});

function parse(form: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const;
  const starts = localInputToIso(parsed.data.starts_at);
  const ends = localInputToIso(parsed.data.ends_at);
  if (ends <= starts) return { error: "Koniec musí byť po začiatku." } as const;
  return { value: { title: parsed.data.title, starts_at: starts, ends_at: ends, note: parsed.data.note || null } } as const;
}

export async function saveActivity(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  const p = parse(form);
  if ("error" in p) return { error: p.error };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("activities").update(p.value).eq("id", id)
    : await supabase.from("activities").insert(p.value);
  if (error) return { error: dbError(error) };
  revalidatePath("/", "layout");
  redirect("/aktivity");
}

export async function deleteActivity(id: string): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.from("activities").delete().eq("id", id);
  if (error) return { error: dbError(error) };
  revalidatePath("/", "layout");
  redirect("/aktivity");
}
