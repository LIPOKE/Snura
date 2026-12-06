# Šnúra – zadanie aplikácie

Spoločný kalendár, booking termínov, vyúčtovanie a zmluvy pre uzavreté tímy (stand-up, divadlo, podcasty).
Vizuálny návrh: https://claude.ai/artifact/SJ1yLjcm1mdmGR39As7wAF (plátno „Šnúra – návrh aplikácie“).

---

## 1. Pojmy

| Pojem | Význam |
|---|---|
| Používateľ | Jeden človek, jeden účet. Môže byť vo viacerých skupinách. |
| Skupina | Uzavretý projekt/tím (napr. „Stand-up turné 2026“). Dáta jednej skupiny nevidí nikto mimo nej. |
| Úloha | Rola používateľa **v konkrétnej skupine**: `herec`, `manazer`, `produkcia`, `hudobnik`, `host`. Jeden človek môže mať v skupine viac úloh, v rôznych skupinách rôzne. |
| Správca | Vlastník celej aplikácie. Nadradené GDPR oprávnenia nad všetkými osobnými údajmi. |
| Aktivita | Osobná položka v kalendári člena (skúška, rádio…). |
| Podujatie | Vystúpenie, ktoré navrhuje manažér a schvaľujú účinkujúci. |

## 2. Technológie

- Next.js (App Router, TypeScript), PWA (pridanie na plochu telefónu)
- Supabase: Postgres, Auth (e-mail + heslo, pozvánky odkazom), Storage (PDF zmlúv, bločky), Row Level Security
- Vercel (hosting), Google Calendar API (OAuth, `freeBusy` + zápis udalostí)
- Generovanie PDF zo šablóny .docx (napr. docxtemplater → PDF)
- Písma: Space Grotesk (nadpisy), Inter (text). Farby: Noc #15131C, Papier #F6F3EC, Žiarovka #E8A33D, Kobalt #2F4FC9.
- Jazyk rozhrania: slovenčina. Meny: EUR.

## 3. Dátový model (návrh)

Všetky sumy ukladať v **centoch ako celé čísla**.

- `profiles` – id (= auth user), meno, telefón, dátum narodenia, adresa, iban, vysporiadanie (`zmluva` | `faktura`), obchodné meno, ičo, dič, ďalšie údaje podľa predlohy zmluvy, spotreba vozidla (l/100 km), špz
- `groups` – id, názov
- `group_members` – group_id, user_id, roles (pole úloh), honorár produkcie / hudobníka / hosťa (predvolené sumy)
- `invitations` – group_id, e-mail, úlohy, token, platnosť (7 dní), stav
- `activities` – user_id, začiatok, koniec, názov (osobné aktivity)
- `events` – group_id, názov, typ, začiatok, mesto, partner, kontakt, stav zmluvy, technické požiadavky (splnené/nesplnené), externé nazvučenie (áno/nie), spôsob spolupráce (`najom` | `80_20` | `70_30` | `fixna`), suma nájmu/fixnej sumy, predaj vstupeniek (`my` | `oni`), ticketing spoločný (bool), hudobník (user_id alebo text), honorár hudobníka, hosť (user_id alebo text), honorár hosťa, produkcia (user_id), honorár produkcie, reklama, stav
- `event_participants` – event_id, user_id, stav (`caka` | `potvrdil` | `odmietol`), potvrdil_kto (user_id – sám alebo manažér), čas
- `event_settlements` – event_id, predané vstupenky, celkové príjmy, ticketing, uzavreté (kedy, kto)
- `travel_claims` – event_id, user_id, km, spotreba, cena paliva → vypočítaná suma
- `expenses` – event_id (môže byť null pri zrušenom podujatí), položka, kategória, suma, uhradil (user_id), bloček (súbor), preplatené (kedy)
- `monthly_settlements` – group_id, mesiac, uzavreté
- `documents` – user_id, group_id, typ (`zmluva` | `podklad_faktura`), obdobie alebo event_id, súbor PDF, stav
- `budget_ledger` – group_id, dátum, typ (`zvysok` | `zrusene` | `prenos` | `vydavok`), suma (+/−), popis, event_id
- `calendar_connections` – user_id, provider (`google`), tokeny (šifrovane), zapisovať potvrdené (bool)
- `audit_log` – kto, čo, nad čím (najmä prístup a zmeny osobných údajov)

## 4. Stavy podujatia

`navrh` → (všetci potvrdili) `potvrdene` → `zazmluvnene` → `odohrane` → `vyuctovane` (uzavreté)
Kedykoľvek: `zrusene`.

- Manažér môže potvrdiť termín **za ktoréhokoľvek člena** (uloží sa `potvrdil_kto`).
- Detaily podujatia (mesto, partner…) sa dajú vypĺňať po potvrdení termínu.
- Pri zrušení: manažér potvrdí už vzniknuté výdavky → zapíšu sa do `budget_ledger` ako mínus; kto ich uhradil z vlastného, tomu sa preplatia mimo mesačného vyúčtovania.

## 5. Oprávnenia (v rámci skupiny)

| Čo | Manažér | Herec | Produkcia / Hudobník / Hosť |
|---|---|---|---|
| Spoločný kalendár, vlastné aktivity | áno | áno | áno |
| Prepojenie osobného kalendára | áno | áno | áno |
| Obsadenosť ostatných (len čas, bez detailov) | áno | nie | nie |
| Detail podujatia | áno | áno | áno |
| Vyúčtovanie podujatia, mesačné vyúčtovanie | áno | áno | **nie** |
| Vlastný honorár a výdavky | áno | áno | áno |
| Zadávanie cestovného | áno | áno | nie |
| Navrhovanie a úprava podujatí, potvrdenie za člena | áno | nie | nie |
| Uzavretie vyúčtovania, predlohy zmlúv | áno | nie | nie |
| Zakladanie členov a pozvánky | áno | nie | nie |
| Osobné údaje ostatných | áno (v skupine) | len svoje | len svoje |

- Pri viacerých úlohách v jednej skupine platí vyšší prístup.
- **Vynucovať v databáze (RLS)**, nie len skrytím obrazovky.
- Registrácia: každý sa môže zaregistrovať sám; úlohu v skupine prideľuje manažér. Manažér môže profil aj založiť a poslať pozvánku – heslo si nastaví člen sám cez odkaz, meno aj heslo si môže zmeniť.

## 6. Výpočty

### 6.1 Náš príjem z podujatia
- `najom`: príjmy − nájom
- `80_20` / `70_30`: **vyššie percento je vždy naše.** Základ = celkové príjmy; ak predávame my a ticketing je označený ako spoločný, základ = príjmy − ticketing.
  náš príjem = základ × 0,8 alebo 0,7
- `fixna`: dohodnutá suma

### 6.2 Ticketing
- Predáva spoluorganizátor (`oni`) → ticketing nás nezaujíma, do vyúčtovania nevstupuje.
- Predávame my, nie spoločný → náš náklad (odpočíta sa z nášho príjmu).
- Predávame my, spoločný (len pri 80/20, 70/30) → odpočíta sa pred delením (6.1), už nie znova.

### 6.3 Cestovné (herci a manažér)
`km × spotreba / 100 × cena paliva + km × 0,10 €` (amortizácia). Spotreba sa predvyplní z profilu. Pri spoločnej jazde zadáva km len vodič.

### 6.4 Zisk a rozdelenie
zisk = náš príjem − ticketing (ak náš a nie spoločný) − reklama − honorár hudobníka − honorár hosťa − honorár produkcie − cestovné spolu − ostatné výdavky

- Delí sa medzi **manažéra a hercov rovným dielom** (pri 4 ľuďoch 25 %).
- Podiel = `floor(zisk / počet / 50) × 50` (zaokrúhlenie nadol na 50 €). Pri zisku ≤ 0 je podiel 0.
- Zvyšok = zisk − podiel × počet → `budget_ledger` (typ `zvysok`).
- Výplata človeka za podujatie = podiel + jeho cestovné. **V zmluve/faktúre je to jedna položka** (nerozpisovať).
- Ostatné výdavky uhradené členmi sa preplácajú **mimo** mesačného vyúčtovania.

### 6.5 Testovacie príklady (musia prejsť)
Príjmy 2 700 €, 70/30, predávame my, ticketing 135 €, reklama 120 €, hudobník 250 €, hosť 150 €, produkcia 200 €, výdavky 265 €, cestovné Jana 400 km / 6,5 l / 1,55 € a Marek 400 km / 5,2 l / 1,49 €, 4 ľudia v delení.

- Cestovné: Jana 80,30 € (palivo 40,30 + amortizácia 40), Marek 70,99 €, spolu 151,29 €
- Ticketing nie spoločný: náš príjem 1 890 €, zisk 618,71 €, podiel 150 €, do budgetu 18,71 €, výplata Jana 230,30 €
- Ticketing spoločný: základ 2 565 €, náš príjem 1 795,50 €, zisk 659,21 €, podiel 150 €, do budgetu 59,21 €

## 7. Zmluvy a faktúry

| Úloha | Kedy sa generuje dokument |
|---|---|
| Herec, manažér, produkcia | mesačne, posledný deň v mesiaci, za všetky **uzavreté** podujatia mesiaca |
| Hudobník, hosť | ku každému podujatiu, keď je potvrdená účasť **a** vyplnený honorár |

- `zmluva` → vyplnená zmluva o umeleckej činnosti z predlohy (.docx) → PDF, e-mailom členovi.
- `faktura` → podklad k faktúre (komu, za čo, suma); faktúru vystavuje člen.
- Mesačná zmluva obsahuje tabuľku: dátum, podujatie a miesto, odmena (podiel + cestovné ako jedna suma), súčet.
- Pred koncom mesiaca upozorniť manažéra na neuzavreté vyúčtovania.

## 8. Budget

- Vedie sa po skupinách, ročne; zostatok (aj záporný) sa prenáša do ďalšieho roka.
- Príjmy: zvyšky po rozdelení. Výdavky: náklady zrušených podujatí, ručné výdavky z budgetu.
- Prehľad: prenos, zvyšky, náklady zrušených, aktuálny stav (zisk/strata), vývoj po mesiacoch, zoznam pohybov.

## 9. Kalendáre

- Každý člen (každá úloha) si môže prepojiť **Google Kalendár** (Outlook a iCloud neskôr).
- Manažér vidí obsadenosť ostatných **len ako čas** („Obsadené 10:00–13:00“), bez názvu, miesta a popisu. Podujatia vlastnej skupiny vidí s názvom.
- Hľadanie termínu: mapa mesiaca s počtom voľných v nastaviteľnom okne (predvolene 19:00–23:00), detail dňa s časovou osou.
- Po potvrdení termínu sa podujatie zapíše do Google Kalendára člena (ak to má zapnuté); zmena a zrušenie sa synchronizujú. Návrhy sa nezapisujú.
- Google OAuth aplikácia potrebuje overenie u Google (do overenia max. 100 testovacích používateľov).

## 10. Fázy

1. **Základ:** registrácia, pozvánky, skupiny, úlohy, profil, spoločný kalendár, osobné aktivity, návrh podujatia, schválenie (aj za člena), RLS podľa časti 5.
   *Hotové keď:* manažér založí skupinu, pozve 3 ľudí, navrhne termín, všetci ho potvrdia na mobile.
2. **Google Kalendár:** prepojenie, obsadenosť (len čas), hľadanie termínu, zápis potvrdených podujatí.
3. **Podujatie a vyúčtovanie:** detail podujatia, vyúčtovanie s výpočtami (časť 6) + testy s príkladmi 6.5, cestovné, výdavky s bločkami.
4. **Mesiac a rok:** mesačné vyúčtovanie, generovanie zmlúv a podkladov k faktúram, budget, zrušenie podujatia.
5. **Asistent:** pripomienky, kolízie, hľadanie spoločného voľna (Claude API).

## 11. Otvorené otázky

- Presné polia predlohy zmluvy o umeleckej činnosti (dodať .docx).
- Kontrola výpočtov a zdanenia u účtovníka; sadzba amortizácie 0,10 €/km.
- GDPR: zásady spracovania, súhlas pri registrácii, kto je prevádzkovateľ.
- Je počet ľudí v delení vždy „manažér + všetci herci v skupine“, alebo len tí, ktorí na podujatí účinkovali?
