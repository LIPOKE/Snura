# Šnúra

Aplikácia pre uzavreté tímy: spoločný kalendár, booking termínov, vyúčtovanie podujatí, zmluvy a budget.
Úplné zadanie: `docs/SPEC.md` – pred každou väčšou zmenou si prečítaj príslušnú časť.
Vizuálny návrh obrazoviek: https://claude.ai/artifact/SJ1yLjcm1mdmGR39As7wAF

## Pravidlá projektu

- Stack: Next.js (App Router, TypeScript), Supabase (Postgres, Auth, Storage, RLS), Vercel.
- Rozhranie je **po slovensky**. Kód, názvy v databáze a komentáre môžu byť anglicky.
- Sumy ukladaj a počítaj v **centoch (celé čísla)**, formátuj až pri zobrazení (`1 234,50 €`).
- Oprávnenia vynucuj v **Row Level Security**, nie len v rozhraní. Úlohy platia vždy pre konkrétnu skupinu.
- Výpočty vyúčtovania (SPEC časť 6) drž v jednom module s jednotkovými testami; príklady zo SPEC 6.5 musia prejsť.
- Osobné údaje (adresa, IBAN, dátum narodenia) nikdy nelogovať; prístup k nim zapisovať do `audit_log`.
- Tokeny Google Kalendára ukladať šifrované; manažérovi ukazovať z cudzích kalendárov len čas obsadenosti.
- Pracuj po fázach (SPEC časť 10). Na konci fázy over kritérium „Hotové keď“.
- Pred commitom spusti lint, typecheck a testy.
