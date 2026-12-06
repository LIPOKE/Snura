import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildCalendar } from "@/lib/ical";
import { EVENT_STATUS_LABEL } from "@/lib/roles";

export const dynamic = "force-dynamic";

const FEED_STATUSES = ["potvrdene", "zazmluvnene", "odohrane", "vyuctovane"] as const;

/**
 * Odber kalendára (iCal). Prístup len cez tajný token; v DB je jeho SHA-256.
 * Obsahuje iba potvrdené podujatia, na ktorých sa používateľ zúčastňuje – bez financií.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const raw = token.replace(/\.ics$/, "");
  if (!/^[0-9a-f]{48}$/.test(raw)) return new Response("Nenájdené", { status: 404 });

  const admin = createAdminClient();
  const hash = createHash("sha256").update(raw).digest("hex");
  const { data: feed } = await admin.from("calendar_feeds").select("user_id").eq("token_hash", hash).maybeSingle();
  if (!feed) return new Response("Nenájdené", { status: 404 });

  const since = new Date(Date.now() - 180 * 86_400_000).toISOString();
  const { data: rows, error } = await admin
    .from("event_participants")
    .select("status, events!inner(id, title, starts_at, ends_at, city, venue, status, updated_at, group_id, groups(name))")
    .eq("user_id", feed.user_id)
    .neq("status", "odmietol")
    .in("events.status", [...FEED_STATUSES])
    .gte("events.starts_at", since);
  if (error) return new Response("Chyba", { status: 500 });

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const events = (rows ?? []).map(({ events: e }) => ({
    uid: `${e.id}@snura`,
    title: e.title,
    starts: e.starts_at,
    ends: e.ends_at,
    location: [e.venue, e.city].filter(Boolean).join(", ") || null,
    description: `${e.groups?.name ?? ""} · ${EVENT_STATUS_LABEL[e.status]}`,
    url: `${site}/skupiny/${e.group_id}/podujatia/${e.id}`,
    updated: e.updated_at,
  }));

  return new Response(buildCalendar("Šnúra", events), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Cache-Control": "private, max-age=900",
      "Content-Disposition": 'inline; filename="snura.ics"',
    },
  });
}
