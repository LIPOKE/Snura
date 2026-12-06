/**
 * Prevod textu zo vstupu („1 234,50“, „1234.5“, „250 €“) na centy. Prázdne → 0.
 * Vracia null pri neplatnom vstupe. Sumy sa ukladajú v centoch (SPEC 3).
 */
export function parseEuroToCents(input: FormDataEntryValue | null | undefined): number | null {
  const raw = String(input ?? "")
    .replace(/[\s €]/g, "")
    .replace(",", ".");
  if (raw === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return null;
  const [whole, frac = ""] = raw.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

/** Centy → text do vstupu („1234,50“, bez meny). */
export function centsToInput(cents: number | null | undefined): string {
  if (!cents) return "";
  const e = Math.floor(cents / 100);
  const c = cents % 100;
  return c ? `${e},${String(c).padStart(2, "0")}` : String(e);
}

/** Desatinné číslo zo vstupu („6,5“) alebo null. */
export function parseDecimal(input: FormDataEntryValue | null | undefined): number | null {
  const raw = String(input ?? "").trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(raw)) return null;
  return Number(raw);
}
