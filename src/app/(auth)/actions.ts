"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { authError } from "@/lib/errors";
import type { FormState } from "@/components/ui";

const site = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** Povolené len relatívne cesty v rámci aplikácie (ochrana pred open redirect). */
function safeNext(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/";
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? "").trim(),
    password: String(form.get("password") ?? ""),
  });
  if (error) return { error: authError(error), data: { email: String(form.get("email") ?? "") } };
  redirect(safeNext(form.get("next")));
}

const signUpSchema = z.object({
  full_name: z.string().trim().min(2, "Zadajte meno a priezvisko."),
  email: z.string().trim().email("Zadajte platný e-mail."),
  password: z.string().min(8, "Heslo musí mať aspoň 8 znakov."),
  consent: z.literal("on", { message: "Na registráciu je potrebný súhlas so spracovaním údajov." }),
});

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(form));
  const data = { full_name: String(form.get("full_name") ?? ""), email: String(form.get("email") ?? "") };
  if (!parsed.success) return { error: parsed.error.issues[0].message, data };

  const next = safeNext(form.get("next"));
  const supabase = await createClient();
  const { data: res, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.full_name },
      emailRedirectTo: `${site()}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) return { error: authError(error), data };
  if (!res.session) return { ok: "Poslali sme vám e-mail na potvrdenie účtu. Po kliknutí na odkaz sa prihlásite." };
  redirect(next);
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim();
  if (!email) return { error: "Zadajte e-mail." };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${site()}/auth/confirm?next=/nove-heslo` });
  // Neprezrádzame, či účet existuje.
  return { ok: "Ak účet s týmto e-mailom existuje, poslali sme naň odkaz na nové heslo." };
}

export async function setNewPassword(_: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  const fullName = form.get("full_name");
  if (password.length < 8) return { error: "Heslo musí mať aspoň 8 znakov." };
  if (password !== form.get("password2")) return { error: "Heslá sa nezhodujú." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Odkaz vypršal. Požiadajte o nový." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: authError(error) };

  if (typeof fullName === "string" && fullName.trim().length >= 2) {
    await supabase.from("profiles").update({ full_name: fullName.trim() }).eq("id", user.id);
  }
  redirect(safeNext(form.get("next")));
}
