/**
 * SPEC 10, fáza 1 – „Hotové keď“: manažér založí skupinu, pozve 3 ľudí,
 * navrhne termín, všetci ho potvrdia na mobile.
 */
import { expect, test, type Browser, type Page } from "@playwright/test";

const MAILPIT = "http://127.0.0.1:54324";
const run = Date.now().toString(36);
const email = (who: string) => `${who}-${run}@test.snura`;
const PASSWORD = "silne-heslo-123";

async function newPhone(browser: Browser) {
  const ctx = await browser.newContext({ ...test.info().project.use });
  return ctx.newPage();
}

async function inviteLinkFromMail(to: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const { messages } = (await res.json()) as { messages: { ID: string }[] };
    if (messages?.length) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()) as { HTML: string };
      const href = msg.HTML.match(/href="([^"]+)"/)?.[1];
      if (href) return href.replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`E-mail pre ${to} neprišiel`);
}

async function confirmOnHome(page: Page, title: string) {
  await page.goto("/");
  const card = page.getByRole("region", { name: `Termín ${title}` });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Potvrdiť termín" }).click();
  await expect(card).toBeHidden();
}

test("manažér založí skupinu, pozve 3 ľudí, navrhne termín a všetci ho potvrdia", async ({ page, browser }) => {
  // 0. Lucia sa zaregistruje sama (úlohu jej pridelí manažér pozvánkou)
  const lucia = await newPhone(browser);
  await lucia.goto("/registracia");
  await lucia.getByLabel("Meno a priezvisko").fill("Lucia Hudobníčka");
  await lucia.getByLabel("E-mail").fill(email("lucia"));
  await lucia.getByLabel(/^Heslo/).fill(PASSWORD);
  await lucia.getByLabel(/Súhlasím/).check();
  await lucia.getByRole("button", { name: "Vytvoriť účet" }).click();
  await expect(lucia.getByText(/Zatiaľ nie si v žiadnej skupine/)).toBeVisible();

  // 1. Manažér sa zaregistruje
  await page.goto("/registracia");
  await page.getByLabel("Meno a priezvisko").fill("Peter Manažér");
  await page.getByLabel("E-mail").fill(email("peter"));
  await page.getByLabel(/^Heslo/).fill(PASSWORD);
  await page.getByLabel(/Súhlasím/).check();
  await page.getByRole("button", { name: "Vytvoriť účet" }).click();
  await expect(page.getByRole("heading", { name: /Ahoj Peter/ })).toBeVisible();

  // 2. Založí skupinu
  await page.getByRole("button", { name: "+ Založiť skupinu" }).click();
  await page.getByLabel("Názov skupiny").fill(`Stand-up turné ${run}`);
  await page.getByRole("button", { name: "Založiť skupinu" }).click();
  await expect(page).toHaveURL(/\/skupiny\/[0-9a-f-]+\/clenovia$/);
  const groupUrl = page.url().replace(/\/clenovia$/, "");

  // 3. Pozve 3 ľudí (Jana a Marek herci, Lucia hudobníčka)
  for (const [who, name, role] of [
    ["jana", "Jana Herečka", "herec"],
    ["marek", "Marek Herec", "herec"],
    ["lucia", "", "hudobník"],
  ] as const) {
    await page.getByLabel("E-mail").fill(email(who));
    await page.getByLabel(/^Meno/).fill(name);
    const roles = page.getByRole("group", { name: "Úlohy v skupine" });
    if (role !== "herec") {
      await roles.getByLabel("herec").uncheck();
      await roles.getByLabel(role).check();
    }
    await page.getByRole("button", { name: "Poslať pozvánku" }).click();
    // čakáme na výsledok práve tejto pozvánky (formulár sa po nej vyprázdni)
    await expect(page.getByRole("status")).toContainText(who === "lucia" ? "už má účet" : email(who));
    await expect(page.getByTestId("invite-link")).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: "Čakajúce pozvánky" })).toBeVisible();

  // 4. Jana a Marek prijmú pozvánku z e-mailu na svojom mobile a nastavia si heslo
  const phones: Record<string, Page> = {};
  for (const who of ["jana", "marek"]) {
    const p = await newPhone(browser);
    await p.goto(await inviteLinkFromMail(email(who)));
    await expect(p.getByRole("heading", { name: "Vitaj v Šnúre" })).toBeVisible();
    await p.getByLabel(/^Heslo \(/).fill(PASSWORD);
    await p.getByLabel("Heslo znova").fill(PASSWORD);
    await p.getByRole("button", { name: "Uložiť heslo" }).click();
    await p.getByRole("button", { name: "Prijať pozvánku" }).click();
    await expect(p).toHaveURL(new RegExp(groupUrl.replace(/^.*\/skupiny/, "/skupiny") + "$"));
    phones[who] = p;
  }

  // Lucia si účet založila sama ešte pred pozvaním → pozvánku vidí po prihlásení na prehľade
  {
    const p = lucia;
    await p.goto("/");
    const inv = p.getByRole("region", { name: "Pozvánka" });
    await expect(inv).toContainText(`Stand-up turné ${run}`);
    await inv.getByRole("button", { name: "Prijať pozvánku" }).click();
    await expect(p.getByRole("heading", { name: `Stand-up turné ${run}` })).toBeVisible();
    phones.lucia = p;
  }

  // 5. Manažér navrhne termín pre všetkých štyroch
  await page.goto(`${groupUrl}/clenovia`);
  await expect(page.getByText("Jana Herečka")).toBeVisible();
  await expect(page.getByText("Lucia Hudobníčka")).toBeVisible();
  await page.goto(`${groupUrl}/podujatia/novy`);
  const title = `Stand-up Košice ${run}`;
  await page.getByLabel("Názov").fill(title);
  await page.getByLabel("Dátum").fill("2027-02-12");
  await page.getByLabel("Začiatok").fill("19:30");
  await page.getByLabel("Mesto").fill("Košice");
  const who = page.getByRole("group", { name: "Kto má termín potvrdiť" });
  await expect(who.getByLabel(/Jana/)).toBeChecked();
  await expect(who.getByLabel(/Lucia/)).not.toBeChecked();
  await who.getByLabel(/Lucia/).check();
  await page.getByRole("button", { name: "Poslať na schválenie" }).click();
  await expect(page.getByText("Návrh – čaká na schválenie")).toBeVisible();
  await expect(page.getByText("potvrdili 1 z 4")).toBeVisible();

  // 6. Všetci traja potvrdia na mobile
  await confirmOnHome(phones.jana, title);
  await confirmOnHome(phones.marek, title);
  await page.reload();
  await expect(page.getByText("Návrh – čaká na schválenie")).toBeVisible();
  await confirmOnHome(phones.lucia, title);

  // 7. Podujatie je potvrdené
  await page.reload();
  await expect(page.getByText("Potvrdené tímom")).toBeVisible();
  await expect(page.getByText("potvrdili 4 z 4")).toBeVisible();

  // a vidia ho aj členovia v kalendári skupiny
  await phones.jana.goto(`${groupUrl.replace(/^.*\/skupiny/, "/skupiny")}?m=2027-02&d=2027-02-12`);
  await expect(phones.jana.getByRole("region", { name: "Detail dňa" }).getByText(title)).toBeVisible();
});
