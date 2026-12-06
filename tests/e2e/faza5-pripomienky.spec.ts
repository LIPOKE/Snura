/**
 * Fáza 5 – „Hotové keď“ (schválené): manažér navrhne termín v čase, keď má Jana aktivitu, a formulár
 * ukáže „Jana – má obsadené 18:00–22:00“ bez názvu aktivity. Jana nepotvrdí do 1 dňa → dostane
 * pripomienku v zvončeku (push, ak ho má zapnutý). Pri potvrdzovaní vidí kolíziu so svojou aktivitou.
 * Čas „o deň neskôr“ sa nasimuluje posunutím asked_at; pripomienky vytvorí cron endpoint.
 */
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { admin, url } from "../db/helpers";
import { localInputToIso } from "../../src/lib/time";

const run = Date.now().toString(36);
const PASSWORD = "silne-heslo-123";
const DAY = "2027-03-05";

async function user(name: string) {
  const email = `${name.split(" ")[0].toLowerCase()}5-${run}@test.snura`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error;
  const db = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await db.auth.signInWithPassword({ email, password: PASSWORD });
  return { id: data.user.id, email, db };
}

async function login(page: Page, email: string) {
  await page.goto("/prihlasenie");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Heslo").fill(PASSWORD);
  await page.getByRole("button", { name: /Prihlásiť/ }).click();
  await expect(page.getByRole("heading", { name: /Ahoj/ })).toBeVisible();
}

test("kolízie pri návrhu a pripomienka nepotvrdeného termínu", async ({ page, browser }) => {
  const peter = await user("Peter Manažér");
  const jana = await user("Jana Herečka");
  const gid = (await peter.db.rpc("create_group", { p_name: `Turné ${run}` })).data as string;
  await admin.from("group_members").insert({ group_id: gid, user_id: jana.id, roles: ["herec"] });
  const act = await jana.db.from("activities").insert({ title: "Tajný tréning", starts_at: localInputToIso(`${DAY}T18:00`), ends_at: localInputToIso(`${DAY}T22:00`) });
  expect(act.error).toBeNull();

  // 1. Návrh v čase Janinej aktivity – len čas, bez názvu
  await login(page, peter.email);
  await page.goto(`/skupiny/${gid}/podujatia/novy?d=${DAY}&t=19:30`);
  const clash = page.getByRole("status", { name: "Kolízie termínu" });
  await expect(clash).toContainText("Jana Herečka – má obsadené 18:00–22:00");
  await expect(clash).not.toContainText("Tajný");
  // posun na neskorší čas kolíziu zruší
  await page.getByLabel("Začiatok").fill("22:30");
  await expect(clash).toBeHidden();
  await page.getByLabel("Začiatok").fill("19:30");
  await expect(clash).toBeVisible();
  const title = `Stand-up Nitra ${run}`;
  await page.getByLabel("Názov").fill(title);
  await page.getByRole("button", { name: "Poslať na schválenie" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByTestId(`clash-${jana.id}`)).toContainText("má obsadené 18:00–22:00");
  await expect(page.getByText("Tajný")).toHaveCount(0);
  const eventId = page.url().split("/").pop()!;

  // 2. Deň bez odpovede → cron vytvorí pripomienku
  const cron = () => page.request.get("/api/cron/pripomienky", { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
  expect((await page.request.get("/api/cron/pripomienky")).status()).toBe(401);
  await admin.from("event_participants").update({ asked_at: new Date(Date.now() - 25 * 3_600_000).toISOString() }).eq("event_id", eventId).eq("user_id", jana.id);
  const res = await cron();
  expect(res.status()).toBe(200);
  expect((await res.json()).created).toBeGreaterThanOrEqual(1);
  expect((await (await cron()).json()).created).toBe(0); // idempotentné

  // 3. Jana: zvonček, upozornenie, kolízia pri potvrdzovaní, nastavenie push
  const ctx = await browser.newContext({ ...test.info().project.use });
  const janaPage = await ctx.newPage();
  await login(janaPage, jana.email);
  await expect(janaPage.getByTestId("unread-count")).toHaveText("1");
  const card = janaPage.getByRole("region", { name: `Termín ${title}` });
  await expect(card.getByRole("status", { name: "Tvoje kolízie" })).toContainText("Tajný tréning 18:00–22:00");
  await janaPage.getByRole("link", { name: /Upozornenia/ }).click();
  const n = janaPage.getByRole("listitem", { name: `Upozornenie Potvrď termín: ${title}` });
  await expect(n).toContainText("05. 03. 2027 o 19:30");
  await expect(janaPage.getByTestId("unread-count")).toBeHidden({ timeout: 10_000 });
  await n.getByRole("link").click();
  await expect(janaPage.getByRole("heading", { name: title })).toBeVisible();
  await janaPage.goto("/profil");
  await expect(janaPage.getByRole("heading", { name: "Notifikácie na mobile" })).toBeVisible();
  await ctx.close();

  // cudzia pripomienka nie je vidieť
  expect((await peter.db.from("notifications").select("id").eq("user_id", jana.id)).data).toEqual([]);
});
