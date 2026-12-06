import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { eventEnd, findConflicts, type Busy } from "./conflicts";

type Db = SupabaseClient<Database>;

/**
 * Manažér: obsadenosť členov skupiny v intervale. Aktivity a podujatia iných skupín len ako čas
 * (group_busy), podujatia tejto skupiny s názvom.
 */
export async function groupConflicts(db: Db, groupId: string, starts: string, ends: string, excludeEventId?: string) {
  const [{ data: busyRows }, { data: own }] = await Promise.all([
    db.rpc("group_busy", { p_group: groupId, p_from: starts, p_to: ends }),
    db
      .from("events")
      .select("id, title, starts_at, ends_at, event_participants(user_id, status)")
      .eq("group_id", groupId)
      .neq("status", "zrusene")
      .lt("starts_at", ends)
      .gte("starts_at", new Date(new Date(starts).getTime() - 2 * 86_400_000).toISOString()),
  ]);
  const busy: Busy[] = (busyRows ?? []).map((b) => ({ userId: b.user_id, starts: b.starts_at, ends: b.ends_at, title: null }));
  for (const e of own ?? [])
    for (const p of e.event_participants ?? [])
      if (p.status !== "odmietol")
        busy.push({ userId: p.user_id, starts: e.starts_at, ends: eventEnd(e.starts_at, e.ends_at), title: e.title, eventId: e.id });
  return findConflicts(starts, ends, busy, excludeEventId);
}

/** Člen: vlastné aktivity a vlastné podujatia (vo všetkých skupinách) – s názvami, sú jeho. */
export async function myConflicts(db: Db, userId: string, starts: string, ends: string, excludeEventId?: string): Promise<Busy[]> {
  const from = new Date(new Date(starts).getTime() - 2 * 86_400_000).toISOString();
  const [{ data: acts }, { data: evs }] = await Promise.all([
    db.from("activities").select("title, starts_at, ends_at").eq("user_id", userId).lt("starts_at", ends).gt("ends_at", starts),
    db
      .from("event_participants")
      .select("status, events!inner(id, title, status, starts_at, ends_at)")
      .eq("user_id", userId)
      .neq("status", "odmietol")
      .neq("events.status", "zrusene")
      .lt("events.starts_at", ends)
      .gte("events.starts_at", from),
  ]);
  const busy: Busy[] = (acts ?? []).map((a) => ({ userId, starts: a.starts_at, ends: a.ends_at, title: a.title }));
  for (const p of evs ?? []) {
    const e = p.events;
    busy.push({ userId, starts: e.starts_at, ends: eventEnd(e.starts_at, e.ends_at), title: e.title, eventId: e.id });
  }
  return findConflicts(starts, ends, busy, excludeEventId).get(userId) ?? [];
}
