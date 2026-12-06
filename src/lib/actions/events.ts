"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/errors";
import { localInputToIso } from "@/lib/time";
import type { FormState } from "@/components/ui";
import type { ParticipantStatus } from "@/lib/roles";

/**
 * Odpoveď na termín. Ak userId nie je prihlásený používateľ, ide o potvrdenie
 * manažérom za člena – oprávnenie overí RLS (event_participants_update) a
 * trigger uloží confirmed_by.
 */
export async function respondToEvent(eventId: string, userId: string, status: ParticipantStatus): Promise<FormState> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("event_participants")
    .update({ status })
    .eq("event_id", eventId)
    .eq("user_id", userId)
    .select("event_id");
  if (error) return { error: dbError(error) };
  if (!data?.length) return { error: "Na túto zmenu nemáte oprávnenie." };
  revalidatePath("/", "layout");
  return { ok: "Uložené." };
}

const eventSchema = z.object({
  title: z.string().trim().min(1, "Zadajte názov.").max(200),
  type: z.string().trim().max(60).default("vystupenie"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Zadajte dátum."),
  start: z.string().regex(/^\d{2}:\d{2}$/, "Zadajte čas začiatku."),
  end: z.union([z.string().regex(/^\d{2}:\d{2}$/), z.literal("")]).default(""),
  city: z.string().trim().max(120).default(""),
  note: z.string().trim().max(2000).default(""),
});

function eventTimes(d: z.infer<typeof eventSchema>) {
  const starts = localInputToIso(`${d.date}T${d.start}`);
  let ends: string;
  if (d.end) {
    ends = localInputToIso(`${d.date}T${d.end}`);
    // koniec po polnoci → nasledujúci deň
    if (ends <= starts) ends = new Date(new Date(ends).getTime() + 86_400_000).toISOString();
  } else {
    ends = new Date(new Date(starts).getTime() + 2 * 3_600_000).toISOString();
  }
  return { starts, ends };
}

export async function proposeEvent(groupId: string, _: FormState, form: FormData): Promise<FormState> {
  const parsed = eventSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const participants = form.getAll("participants").map(String);
  if (participants.length === 0) return { error: "Vyberte aspoň jedného účastníka." };

  const { starts, ends } = eventTimes(parsed.data);
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("propose_event", {
    p_group: groupId,
    p_title: parsed.data.title,
    p_type: parsed.data.type || "vystupenie",
    p_starts_at: starts,
    p_ends_at: ends,
    p_city: parsed.data.city,
    p_note: parsed.data.note,
    p_participants: participants,
  });
  if (error) return { error: dbError(error) };

  // Manažér, ktorý je sám účastníkom, termín navrhol → rovno ho za seba potvrdí.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user && participants.includes(user.id)) {
    await supabase.from("event_participants").update({ status: "potvrdil" }).eq("event_id", id).eq("user_id", user.id);
  }
  revalidatePath("/", "layout");
  redirect(`/skupiny/${groupId}/podujatia/${id}`);
}

export async function updateEvent(groupId: string, eventId: string, _: FormState, form: FormData): Promise<FormState> {
  const parsed = eventSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { starts, ends } = eventTimes(parsed.data);

  const supabase = await createClient();
  const { data: before } = await supabase.from("events").select("starts_at, ends_at").eq("id", eventId).single();
  const { data, error } = await supabase
    .from("events")
    .update({
      title: parsed.data.title,
      type: parsed.data.type || "vystupenie",
      starts_at: starts,
      ends_at: ends,
      city: parsed.data.city || null,
      note: parsed.data.note || null,
    })
    .eq("id", eventId)
    .select("id");
  if (error) return { error: dbError(error) };
  if (!data?.length) return { error: "Upravovať podujatia môže len manažér." };

  // Zmena termínu → všetci musia potvrdiť znova.
  const timeChanged =
    before && (new Date(before.starts_at).getTime() !== new Date(starts).getTime() ||
      new Date(before.ends_at ?? 0).getTime() !== new Date(ends).getTime());
  if (timeChanged) {
    await supabase.from("event_participants").update({ status: "caka" }).eq("event_id", eventId);
  }
  revalidatePath("/", "layout");
  redirect(`/skupiny/${groupId}/podujatia/${eventId}`);
}

export async function cancelEvent(groupId: string, eventId: string): Promise<FormState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("events").update({ status: "zrusene" }).eq("id", eventId).select("id");
  if (error) return { error: dbError(error) };
  if (!data?.length) return { error: "Rušiť podujatia môže len manažér." };
  revalidatePath("/", "layout");
  redirect(`/skupiny/${groupId}/podujatia/${eventId}`);
}
