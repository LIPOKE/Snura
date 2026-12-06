# Šnúra

Spoločný kalendár, booking termínov, vyúčtovanie a zmluvy pre uzavreté tímy (stand-up, divadlo, podcasty).
Zadanie: [`docs/SPEC.md`](docs/SPEC.md) · pravidlá pre vývoj: [`CLAUDE.md`](CLAUDE.md)

**Stav: fáza 1 (Základ)** – registrácia, pozvánky, skupiny, úlohy, profil, spoločný kalendár,
osobné aktivity, návrh podujatia a schválenie (aj za člena), RLS podľa SPEC časť 5.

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

## Nasadenie (Supabase + Vercel)

1. Supabase projekt → `npx supabase link --project-ref <ref>` → `npx supabase db push`.
2. Auth → URL Configuration: Site URL = produkčná adresa, Redirect URLs = `https://<doména>/**`.
3. Auth → Email Templates: obsah z `supabase/templates/invite.html` a `recovery.html`.
4. Auth → SMTP: vlastný SMTP (napr. Resend) – vstavaný pošle len pár e-mailov za hodinu.
5. Vercel: premenné z `.env.example` (`SUPABASE_SERVICE_ROLE_KEY` len ako server-side secret).
6. Správca: `insert into app_admins (user_id) values ('<uuid>');`
