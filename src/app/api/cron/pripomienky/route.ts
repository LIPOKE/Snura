import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPush } from "@/lib/push";

export const dynamic = "force-dynamic";

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  if (!secret) return false;
  const want = Buffer.from(`Bearer ${secret}`);
  const have = Buffer.from(got);
  return want.length === have.length && timingSafeEqual(want, have);
}

/**
 * Pripomienky – spúšťa Vercel Cron (vercel.json). Pravidlá sú v DB (generate_reminders),
 * sú idempotentné, takže nevadí, ak sa spustí viackrát.
 */
export async function GET(req: Request) {
  if (!authorized(req)) return new Response("Neoprávnené", { status: 401 });
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("generate_reminders", {});
  if (error) {
    console.error("generate_reminders", error.message);
    return Response.json({ error: "Pripomienky sa nepodarilo vytvoriť." }, { status: 500 });
  }
  const created = data ?? [];
  const push = await sendPush(
    created.map((n) => ({ userId: n.user_id, payload: { title: n.title, body: n.body, url: n.url, tag: n.dedupe_key } })),
  );
  return Response.json({ created: created.length, ...push });
}
