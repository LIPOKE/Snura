/**
 * SPEC 10, fáza 3 – „Hotové keď“: príklad zo SPEC 6.5 zadaný cez rozhranie dá
 * zisk 618,71 €, podiel 150 €, do budgetu 18,71 € a výplatu Jany 230,30 €.
 * Členovia a odohrané podujatie sa pripravia servisne (pozvánky testuje fáza 1).
 */
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { admin, url } from "../db/helpers";

const run = Date.now().toString(36);
const PASSWORD = "silne-heslo-123";

async function user(name: string) {
  const email = `${name.split(" ")[0].toLowerCase()}-${run}@test.snura`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error;
  return { id: data.user.id, email };
}

test("vyúčtovanie podľa SPEC 6.5 cez rozhranie, uzavretie, budget, iCal", async ({ page }) => {
  const peter = await user("Peter Manažér");
  const jana = await user("Jana Herečka");
  const marek = await user("Marek Herec");
  const lucia = await user("Lucia Herečka");

  const { data: group } = await admin.from("groups").insert({ name: `Turné ${run}`, created_by: peter.id }).select("id").single();
  const gid = group!.id;
  await admin.from("group_members").insert([
    { group_id: gid, user_id: peter.id, roles: ["manazer"] },
    { group_id: gid, user_id: jana.id, roles: ["herec"] },
    { group_id: gid, user_id: marek.id, roles: ["herec"] },
    { group_id: gid, user_id: lucia.id, roles: ["herec"] },
  ]);
  const title = `Stand-up Žilina ${run}`;
  const { data: ev, error } = await admin
    .from("events")
    .insert({ group_id: gid, title, starts_at: "2026-11-20T18:30:00Z", city: "Žilina", created_by: peter.id })
    .select("id")
    .single();
  if (error) throw error;
  await admin.from("event_participants").insert([peter, jana, marek, lucia].map((u) => ({ event_id: ev!.id, user_id: u.id, status: "potvrdil" as const })));
  const eventUrl = `/skupiny/${gid}/podujatia/${ev!.id}`;

  // Prihlásenie manažéra
  await page.goto("/prihlasenie");
  await page.getByLabel("E-mail").fill(peter.email);
  await page.getByLabel("Heslo").fill(PASSWORD);
  await page.getByRole("button", { name: /Prihlásiť/ }).click();
  await expect(page.getByRole("heading", { name: /Ahoj Peter/ })).toBeVisible();

  // 1. Financie na detaile podujatia
  await page.goto(eventUrl);
  await page.getByText("70/30", { exact: true }).click();
  await page.getByLabel("Hudobník (€)").fill("250");
  await page.getByLabel("Hosť (€)").fill("150");
  await page.getByLabel("Produkcia (€)").fill("200");
  await page.getByLabel("Reklama (€)").fill("120");
  await page.getByRole("button", { name: "Uložiť financie" }).click();
  await expect(page.getByText(/Financie uložené|uložen/).first()).toBeVisible();

  // 2. Vyúčtovanie: príjmy
  await page.getByRole("link", { name: /Vyúčtovanie, cestovné a výdavky/ }).click();
  await page.getByLabel("Predané vstupenky (ks)").fill("180");
  await page.getByLabel("Celkové príjmy (€)").fill("2 700");
  await page.getByLabel("Náklady na ticketing (€)").fill("135");
  await page.getByRole("button", { name: "Uložiť príjmy" }).click();
  await expect(page.getByRole("button", { name: "Uložiť príjmy" })).toHaveClass(/btn-outline/);

  // 3. Cestovné Jany a Mareka
  for (const [u, name, cons, price] of [[jana, "Jana Herečka", "6,5", "1,55"], [marek, "Marek Herec", "5,2", "1,49"]] as const) {
    const form = page.getByRole("form", { name: `Cestovné ${name}` });
    await form.getByLabel("Km (tam aj späť)").fill("400");
    await form.getByLabel("Spotreba l/100").fill(cons);
    await form.getByLabel("Palivo €/l").fill(price);
    await form.getByRole("button", { name: "Uložiť cestovné" }).click();
    await expect(page.getByTestId(`payout-${u.id}`)).toBeVisible();
  }

  // 4. Ostatné výdavky 265 € z budgetu, s bločkom
  await page.getByRole("button", { name: "+ Pridať výdavok s bločkom" }).click();
  await page.getByLabel("Za čo").fill("Ubytovanie Žilina");
  await page.getByLabel("Suma (€)").fill("265");
  await page.getByLabel("Uhradil/-a").selectOption("budget");
  await page.getByLabel("Bloček (fotka alebo PDF)").setInputFiles({ name: "blocek.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%test\n") });
  await page.getByRole("button", { name: "Pridať výdavok" }).click();
  await expect(page.getByRole("listitem", { name: "Výdavok Ubytovanie Žilina" })).toBeVisible();

  // 5. Prepočet = SPEC 6.5
  await expect(page.getByTestId("profit")).toContainText("618,71");
  await expect(page.getByTestId("remainder")).toContainText("18,71");
  await expect(page.getByTestId(`payout-${jana.id}`)).toContainText("230,30");
  await expect(page.getByTestId(`payout-${lucia.id}`)).toContainText("150,00");

  // 6. Uzavretie
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Uzavrieť vyúčtovanie" }).click();
  await expect(page.getByRole("button", { name: "Znova otvoriť vyúčtovanie" })).toBeVisible();

  const { data: payouts } = await admin.from("event_payouts").select("user_id, payout_cents").eq("event_id", ev!.id);
  expect(payouts?.find((p) => p.user_id === jana.id)?.payout_cents).toBe(23_030);
  const { data: ledger } = await admin.from("budget_ledger").select("type, amount_cents").eq("event_id", ev!.id);
  expect(ledger).toEqual([{ type: "zvysok", amount_cents: 1871 }]);
  const { data: e2 } = await admin.from("events").select("status").eq("id", ev!.id).single();
  expect(e2?.status).toBe("vyuctovane");

  // 7. Jana vidí svoju výplatu, ale nemôže upravovať (len čítanie)
  const janaDb = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await janaDb.auth.signInWithPassword({ email: jana.email, password: PASSWORD });
  const { error: lockErr } = await janaDb.from("travel_claims").update({ km: 1 }).eq("event_id", ev!.id).eq("user_id", jana.id);
  const { data: janaClaim } = await admin.from("travel_claims").select("km").eq("event_id", ev!.id).eq("user_id", jana.id).single();
  expect(lockErr || janaClaim?.km === 400).toBeTruthy();

  // 8. Hľadanie termínu: deň podujatia sú obsadení všetci štyria
  await page.goto(`/skupiny/${gid}/hladanie?m=2026-11&od=19:00&do=23:00`);
  await expect(page.getByTestId("day-2026-11-20")).toContainText("0/4");
  await expect(page.getByTestId("day-2026-11-21")).toContainText("4/4");

  // 9. iCal odber obsahuje podujatie
  await page.goto("/profil");
  await page.getByRole("button", { name: "Zapnúť odber" }).click();
  const feedUrl = await page.getByTestId("feed-url").inputValue();
  const ics = await (await page.request.get(feedUrl)).text();
  expect(ics).toContain("BEGIN:VCALENDAR");
  expect(ics).toContain(`SUMMARY:${title}`);
  expect((await page.request.get(feedUrl.replace(/[0-9a-f]{8}\.ics$/, "00000000.ics"))).status()).toBe(404);
});
