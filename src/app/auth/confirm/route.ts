import { createServerClient } from "@supabase/ssr";
import { type EmailOtpType } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { relativeRedirect } from "@/lib/redirect";

/** Odkazy z e-mailov (pozvánka, obnova hesla, potvrdenie registrácie). */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const rawNext = searchParams.get("next") ?? "/";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";

  const target =
    type === "invite"
      ? `/nove-heslo?pozvanka=1&next=${encodeURIComponent(next)}`
      : type === "recovery"
        ? "/nove-heslo"
        : next;
  // Session cookies musia ísť priamo na odpoveď s presmerovaním.
  const response = relativeRedirect(target);

  if (tokenHash && type) {
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options)),
      },
    });
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return response;
  }
  return relativeRedirect("/prihlasenie?chyba=odkaz");
}
