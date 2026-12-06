/**
 * Fáza 4 – „Hotové keď“ (schválené): manažér nahrá predlohu a uzavrie mesiac s dvomi vyúčtovanými
 * podujatiami; Jana si stiahne zmluvu s tabuľkou (odmena ako jedna suma, súčet) a cudzie dokumenty
 * nevidí; hudobník dostane podklad k faktúre; manažér vidí pripravené e-maily; zrušené podujatie
 * s výdavkom 80 € je v budgete −80 € a budget ukazuje správny stav s prenosom.
 * Členovia a vyúčtované podujatia sa pripravia servisne / cez API (fázy 1 a 3 to testujú cez UI).
 */
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { PDFDocument } from "pdf-lib";
import { docxText, makeDocx, SAMPLE_TEMPLATE } from "../fixtures/docx";
import { admin, url } from "../db/helpers";

const run = Date.now().toString(36);
const PASSWORD = "silne-heslo-123";
const anon = () => createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });

async function user(name: string) {
  const email = `${name.split(" ")[0].toLowerCase()}4-${run}@test.snura`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error;
  const db = anon();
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

test("mesačné vyúčtovanie, zmluvy z predlohy, podklad k faktúre, pošta, zrušenie a budget", async ({ page, browser }) => {
  const peter = await user("Peter Manažér");
  const jana = await user("Jana Herečka");
  const marek = await user("Marek Herec");
  const lucia = await user("Lucia Hudobníčka");

  const gid = (await peter.db.rpc("create_group", { p_name: `Turné ${run}` })).data as string;
  await admin.from("group_members").insert([
    { group_id: gid, user_id: jana.id, roles: ["herec"] },
    { group_id: gid, user_id: marek.id, roles: ["herec"] },
    { group_id: gid, user_id: lucia.id, roles: ["hudobnik"] },
  ]);
  await admin.from("profiles_private").update({ address: "Hlavná 1, Nitra", iban: "SK31 1200 0000 1987 4263 7541", birth_date: "1990-02-01" }).eq("user_id", jana.id);
  await admin.from("profiles_private").update({ settlement_type: "faktura", address: "Šancová 5, Žilina", ico: "87654321", iban: "SK89 0200 0000 0000 1234 5678" }).eq("user_id", lucia.id);

  // dve podujatia v októbri 2026, vyúčtované cez API manažéra (fáza 3 testuje UI)
  const propose = async (title: string, starts: string, people: string[]) => {
    const { data, error } = await peter.db.rpc("propose_event", { p_group: gid, p_title: title, p_starts_at: starts, p_ends_at: null as unknown as string, p_participants: people });
    if (error) throw error;
    await admin.from("event_participants").update({ status: "potvrdil" }).eq("event_id", data as string);
    await peter.db.from("events").update({ city: "Nitra", venue: "Kino" }).eq("id", data as string);
    return data as string;
  };
  const e1 = await propose(`Stand-up Nitra ${run}`, "2026-10-05T17:00:00Z", [peter.id, jana.id, marek.id, lucia.id]);
  const e2 = await propose(`Stand-up Trnava ${run}`, "2026-10-12T17:00:00Z", [peter.id, jana.id]);
  const e3 = await propose(`Stand-up Prešov ${run}`, "2026-10-26T17:00:00Z", [peter.id, marek.id]);
  await peter.db.from("events").update({ musician_user_id: lucia.id }).eq("id", e1);
  await peter.db.from("event_finance").insert({ event_id: e1, cooperation: "70_30", musician_fee_cents: 25_000 });
  for (const [ev, payouts, remainder] of [
    [e1, [{ userId: jana.id, shareCents: 15_000, travelCents: 8_030, payoutCents: 23_030 }, { userId: peter.id, shareCents: 15_000, travelCents: 0, payoutCents: 15_000 }], 1_871],
    [e2, [{ userId: jana.id, shareCents: 15_000, travelCents: 0, payoutCents: 15_000 }], 0],
  ] as const) {
    await peter.db.from("event_settlements").insert({ event_id: ev, revenue_cents: 100_000 });
    const { error } = await peter.db.rpc("close_settlement", { p_event: ev, p_result: {}, p_payouts: payouts as never, p_remainder_cents: remainder });
    if (error) throw error;
  }
  await marek.db.from("expenses").insert({ group_id: gid, event_id: e3, item: "Záloha za sálu", amount_cents: 8_000, paid_by: marek.id, created_by: marek.id });

  page.on("dialog", (d) => d.accept());
  await login(page, peter.email);

  // 1. Zrušenie podujatia s výdavkom 80 €
  await page.goto(`/skupiny/${gid}/podujatia/${e3}`);
  await page.getByRole("link", { name: "Zrušiť podujatie" }).click();
  await expect(page.getByLabel(/Záloha za sálu/)).toBeChecked();
  await expect(page.getByTestId("cancel-sum")).toContainText("-80,00");
  await page.getByRole("button", { name: "Zrušiť podujatie" }).click();
  await expect(page.getByText("Zrušené").first()).toBeVisible();

  // 2. Predloha zmluvy a objednávateľ
  await page.goto(`/skupiny/${gid}/peniaze/predlohy`);
  await page.getByLabel("Súbor predlohy (.docx)").setInputFiles({ name: "zly.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: makeDocx(["{meno} {priezvisko}"]) });
  await page.getByRole("button", { name: "Nahrať novú verziu" }).click();
  await expect(page.getByText(/Neznáme značky: \{priezvisko\}/)).toBeVisible();
  await page.getByLabel("Súbor predlohy (.docx)").setInputFiles({ name: "zmluva.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: makeDocx(SAMPLE_TEMPLATE) });
  await page.getByRole("button", { name: "Nahrať novú verziu" }).click();
  await expect(page.getByText(/Predloha verzia 1 je nahraná/)).toBeVisible();
  await page.getByLabel("Názov / obchodné meno").fill("Šnúra s.r.o.");
  await page.getByLabel("Sídlo").fill("Hlavná 10, Bratislava");
  await page.getByLabel("IČO").fill("12345678");
  await page.getByRole("button", { name: "Uložiť", exact: true }).click();
  await expect(page.getByText("Údaje objednávateľa uložené.")).toBeVisible();

  // 3. Uzavretie mesiaca
  await page.goto(`/skupiny/${gid}/peniaze?m=2026-10`);
  await expect(page.getByTestId(`statement-${jana.id}`)).toContainText("380,30");
  await page.getByRole("button", { name: "Uzavrieť mesiac" }).click();
  await expect(page.getByText(/Mesiac je uzavretý\. Vytvorené dokumenty: 3\./)).toBeVisible();
  await expect(page.getByTestId("month-status")).toContainText("Uzavretý");

  // 4. Pošta na odoslanie
  await page.goto(`/skupiny/${gid}/peniaze/posta`);
  const janaMail = page.getByRole("article", { name: "E-mail pre Jana Herečka" });
  await expect(janaMail).toContainText("Ahoj Jana,");
  await expect(janaMail).toContainText("Suma spolu: 380,30");
  await expect(janaMail.getByRole("link", { name: /zmluva-2026-10-jana-herecka\.docx/ })).toBeVisible();
  await expect(janaMail.getByRole("link", { name: "Otvoriť v e-maile" })).toHaveAttribute("href", /^mailto:/);
  await expect(page.getByRole("article", { name: "E-mail pre Lucia Hudobníčka" })).toContainText("podklad k faktúre");
  await janaMail.getByRole("button", { name: "Označiť ako odoslané" }).click();
  await expect(page.getByRole("heading", { name: "Neodoslané (2)" })).toBeVisible();

  // 5. Jana si stiahne svoju zmluvu
  const ctx = await browser.newContext({ ...test.info().project.use });
  const janaPage = await ctx.newPage();
  await login(janaPage, jana.email);
  await janaPage.goto("/dokumenty");
  const link = janaPage.getByRole("listitem", { name: /zmluva-2026-10-jana-herecka\.docx/ }).getByRole("link", { name: "Stiahnuť" });
  const docx = await (await janaPage.request.get((await link.getAttribute("href"))!)).body();
  const text = docxText(docx);
  expect(text).toContain("Objednávateľ: Šnúra s.r.o., Hlavná 10, Bratislava, IČO 12345678");
  expect(text).toContain("Umelec: Jana Herečka, nar. 1. 2. 1990, bytom Hlavná 1, Nitra, IBAN SK31 1200 0000 1987 4263 7541");
  expect(text).toContain("Obdobie: október 2026");
  expect(text).toMatch(/5\. 10\. 2026 \| Stand-up Nitra \S+ \| Kino, Nitra \| 230,30\s€/);
  expect(text).toMatch(/12\. 10\. 2026 \| Stand-up Trnava \S+ \| Kino, Nitra \| 150,00\s€/);
  expect(text).toMatch(/Spolu: 380,30\s€/);
  expect(text).not.toContain("Prešov");
  // cudzie dokumenty nevidí
  const { data: visible } = await jana.db.from("documents").select("user_id").eq("group_id", gid);
  expect(visible?.every((d) => d.user_id === jana.id)).toBe(true);
  expect(visible).toHaveLength(1);
  await ctx.close();

  // 6. Hudobníčka dostala podklad k faktúre (PDF)
  const { data: luciaDocs } = await lucia.db.from("documents").select("type, storage_path, total_cents").eq("group_id", gid);
  expect(luciaDocs).toEqual([expect.objectContaining({ type: "podklad_faktura", total_cents: 25_000 })]);
  const pdf = await lucia.db.storage.from("documents").download(luciaDocs![0].storage_path!);
  const loaded = await PDFDocument.load(new Uint8Array(await pdf.data!.arrayBuffer()));
  expect(loaded.getTitle()).toMatch(/^Podklad k faktúre – podujatie Stand-up Nitra/);

  // 7. Budget: počiatočný stav 2025, zvyšok, zrušené −80 €
  await page.goto(`/skupiny/${gid}/peniaze/budget?r=2025`);
  await page.getByText("Počiatočný stav", { exact: true }).click();
  await page.getByLabel("Suma (€)").fill("500");
  await page.getByLabel("Dátum").fill("2025-12-31");
  await page.getByRole("button", { name: "Zapísať" }).click();
  await expect(page.getByTestId("budget-balance")).toContainText("500,00");
  await page.goto(`/skupiny/${gid}/peniaze/budget?r=2026`);
  await expect(page.getByTestId("budget-carry")).toContainText("500,00");
  await expect(page.getByTestId("budget-zrusene")).toContainText("-80,00");
  await expect(page.getByTestId("budget-zvysok")).toContainText("18,71");
  await expect(page.getByTestId("budget-balance")).toContainText("438,71");
  await expect(page.getByRole("listitem", { name: /Náklady zrušeného podujatia: Stand-up Prešov/ })).toContainText("-80,00");
});
