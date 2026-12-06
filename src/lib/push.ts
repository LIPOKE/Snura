import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { createAdminClient } from "./supabase/admin";

export type PushPayload = { title: string; body: string; url: string | null; tag: string };

export function pushConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

/**
 * Pošle push notifikácie na všetky zariadenia daných používateľov.
 * Neplatné odbery (404/410 od push služby) sa zmažú.
 */
export async function sendPush(items: { userId: string; payload: PushPayload }[]): Promise<{ sent: number; removed: number }> {
  if (!pushConfigured() || items.length === 0) return { sent: 0, removed: 0 };
  try {
    // subject musí byť https:// adresa alebo mailto:
    setVapidDetails(process.env.VAPID_SUBJECT || "https://snura.vercel.app", process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  } catch (e) {
    console.error("VAPID nastavenie je neplatné:", (e as Error).message);
    return { sent: 0, removed: 0 };
  }
  const admin = createAdminClient();
  const userIds = [...new Set(items.map((i) => i.userId))];
  const { data: subs } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", userIds);
  let sent = 0;
  const dead: string[] = [];
  await Promise.all(
    items.flatMap((item) =>
      (subs ?? [])
        .filter((s) => s.user_id === item.userId)
        .map(async (s) => {
          try {
            await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(item.payload), { TTL: 86_400, urgency: "normal" });
            sent++;
          } catch (e) {
            const code = (e as { statusCode?: number }).statusCode;
            if (code === 404 || code === 410) dead.push(s.id);
          }
        }),
    ),
  );
  if (dead.length) await admin.from("push_subscriptions").delete().in("id", dead);
  return { sent, removed: dead.length };
}
