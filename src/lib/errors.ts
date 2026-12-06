/** Chyby z databázy: naše vlastné hlášky (P0001, 42501) sú po slovensky, ostatné nahradíme všeobecnou. */
export function dbError(error: { code?: string; message: string } | null | undefined): string | undefined {
  if (!error) return undefined;
  if (error.code === "P0001" || error.code === "42501") return error.message;
  if (error.code === "23505") return "Takýto záznam už existuje.";
  if (error.code === "23514") return "Niektorý údaj nie je platný.";
  console.error("DB error", error.code, error.message);
  return "Niečo sa nepodarilo. Skúste to znova.";
}

const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: "Nesprávny e-mail alebo heslo.",
  user_already_exists: "Účet s týmto e-mailom už existuje. Prihláste sa.",
  email_exists: "Účet s týmto e-mailom už existuje. Prihláste sa.",
  weak_password: "Heslo je príliš slabé (aspoň 8 znakov).",
  email_not_confirmed: "E-mail ešte nie je potvrdený – pozrite si schránku.",
  over_email_send_rate_limit: "Príliš veľa e-mailov za krátky čas. Skúste to o chvíľu.",
  same_password: "Nové heslo musí byť iné ako staré.",
};

export function authError(error: { code?: string; message: string } | null): string | undefined {
  if (!error) return undefined;
  return (error.code && AUTH_MESSAGES[error.code]) || "Prihlásenie sa nepodarilo. Skúste to znova.";
}
