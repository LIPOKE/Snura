# Šnúra

Spoločný kalendár, booking termínov, vyúčtovanie a zmluvy pre uzavreté tímy (stand-up, divadlo, podcasty).
Zadanie: [`docs/SPEC.md`](docs/SPEC.md) · pravidlá pre vývoj: [`CLAUDE.md`](CLAUDE.md)

**Stav: fázy 1, 3, 4 a 5 hotové**
- Fáza 1: registrácia, pozvánky, skupiny, úlohy, profil, spoločný kalendár, osobné aktivity,
  návrh podujatia a schválenie (aj za člena), RLS podľa SPEC časť 5.
- Fáza 3: detaily a financie podujatia, vyúčtovanie so živým prepočtom (`src/lib/settlement.ts`,
  príklady SPEC 6.5), uzavretie/znovuotvorenie, cestovné, výdavky s bločkami (súkromné úložisko),
  zápis zvyšku do budgetu, hľadanie termínu pre manažéra, odber kalendára cez iCal odkaz.
- Fáza 4: zrušenie podujatia s nákladmi do budgetu, mesačné vyúčtovanie (uzavretie/otvorenie),
  zmluvy z nahranej predlohy .docx (značky `{meno}`, `{#polozky}…{/polozky}` – zoznam v aplikácii),
  podklady k faktúram (PDF), „Na odoslanie“ s pripravenými e-mailmi pre manažéra, budget po rokoch
  s prenosom, Moje dokumenty, upozornenia na Prehľade.
- Fáza 5: pripomienky v aplikácii (zvonček, `/upozornenia`) a push na mobil (PWA, Web Push).
  Pravidlá sú v DB (`generate_reminders()`): nepotvrdený termín 1 a 2 dni po návrhu, účastníkom
  deň pred podujatím od 10:00, chýbajúce cestovné 2 dni po podujatí, manažérovi nevyúčtované
  podujatie 2 dni po ňom. Kolízie: pri návrhu a úprave termínu, na detaile podujatia a pri
  potvrdzovaní (cudzie aktivity len ako čas, bez názvu). AI asistent zatiaľ nie je.
- Fáza 2 (Google Kalendár) je zatiaľ odložená. E-maily sa zatiaľ neodosielajú automaticky.

## Lokálny vývoj

Potrebné: Node 22, Docker.

```bash
npm install
npm run db:start          # lokálny Supabase (Postgres, Auth, Mailpit na http://127.0.0.1:54324)
cp .env.example .env.local  # doplň kľúče z `npx supabase status`
npm run dev               # http://localhost:3000  (používaj localhost, nie 127.0.0.1)
```

E-maily (pozvánky, nové heslo) sa lokálne nikam neposielajú – nájdeš ich v Mailpite.

## Testy

```bash
npm run check             # lint + typecheck + unit a RLS testy (vyžaduje bežiaci Supabase)
npm run build && npm run test:e2e   # scenár „Hotové keď“ fázy 1 na mobilnom zobrazení
```

- `src/lib/lib.test.ts` – čas (Europe/Bratislava), formátovanie, úlohy
- `tests/db/rls.test.ts` – oprávnenia priamo v databáze (kto čo vidí a smie meniť)
- `tests/e2e/hotove-ked.spec.ts` – manažér založí skupinu, pozve 3 ľudí, navrhne termín, všetci potvrdia

## Databáza

Migrácie: `supabase/migrations/`. Po zmene schémy: `npm run db:reset && npm run db:types`.

| Tabuľka | Účel |
|---|---|
| `profiles` | meno, telefón, e-mail – vidia spoluhráči |
| `profiles_private` | osobné údaje (GDPR) – priamo len vlastník; manažér/správca cez `get_member_private()` s auditom |
| `app_admins` | správca aplikácie |
| `groups`, `group_members` | skupiny a úlohy (`roles[]`); honoráre čitateľné len cez `member_fees()` |
| `invitations` | pozvánky, v DB len hash tokenu, platnosť 7 dní |
| `activities` | osobné aktivity – vidí len vlastník; manažér len čas cez `group_busy()` |
| `events`, `event_participants` | podujatia a schvaľovanie; trigger prepína `navrh ↔ potvrdene` |
| `audit_log` | kto čítal/menil osobné údaje (bez hodnôt) |
| `event_finance` | spolupráca, predaj vstupeniek, honoráre, reklama – číta úroveň ≥ herec, píše manažér |
| `event_settlements` | príjmy, ticketing, uzavretie (`close_settlement()` / `reopen_settlement()`) |
| `event_payouts` | výplaty po uzavretí – len cez RPC; člen vidí svoju |
| `travel_claims` | cestovné (km, spotreba, cena paliva) – herci a manažér |
| `expenses` + úložisko `receipts` | výdavky s bločkami; člen vidí svoje, preplatenie značí manažér |
| `budget_ledger` | budget skupiny; zvyšok/strata sa zapisuje pri uzavretí vyúčtovania |
| `monthly_settlements` | uzavreté mesiace (`close_month()` / `reopen_month()`); vyúčtovanie v uzavretom mesiaci je zamknuté |
| `contract_templates` + úložisko `templates` | verzie predlohy zmluvy (.docx) – len manažér |
| `documents` + úložisko `documents` | zmluvy a podklady k faktúram s kópiou súm; vidí vlastník a manažér |
| `outbox` | pripravené e-maily (adresát, predmet, text, prílohy), odoslanie značí manažér |
| `notifications` | pripomienky pre člena (vidí a označuje len svoje), vytvára ich `generate_reminders()` |
| `push_subscriptions` | odbery Web Push zariadení člena |
| `calendar_feeds` | hash tajného tokenu pre iCal odber (`/api/kalendar/<token>.ics`) |

## Nasadenie (Supabase + Vercel)

1. Supabase projekt → `npx supabase link --project-ref <ref>` → `npx supabase db push`.
2. Auth → URL Configuration: Site URL = produkčná adresa, Redirect URLs = `https://<doména>/**`.
3. Auth → Email Templates: obsah z `supabase/templates/invite.html` a `recovery.html`.
4. Auth → SMTP: vlastný SMTP (napr. Resend) – vstavaný pošle len pár e-mailov za hodinu.
5. Vercel: premenné z `.env.example` (`SUPABASE_SERVICE_ROLE_KEY` len ako server-side secret).
6. Pripomienky: na Verceli nastav `CRON_SECRET` (náhodný reťazec) a VAPID kľúče z
   `npx web-push generate-vapid-keys` → `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
   `VAPID_SUBJECT` (https adresa aplikácie alebo `mailto:`). Cron v `vercel.json` beží raz denne
   (`/api/cron/pripomienky`, 9:00 UTC – limit plánu Hobby); na pláne Pro môže bežať každú hodinu,
   pravidlá sú idempotentné. Push na iPhone funguje len po „Pridať na plochu“.
7. Správca: `insert into app_admins (user_id) values ('<uuid>');`
