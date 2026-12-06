"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbError } from "@/lib/errors";
import { parseRoles } from "@/lib/roles";
import type { FormState } from "@/components/ui";

const site = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export async function createGroup(_: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get("name") ?? "").trim();
  if (!name) return { error: "Zadajte názov skupiny." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_group", { p_name: name });
  if (error) return { error: dbError(error) };
  revalidatePath("/", "layout");
  redirect(`/skupiny/${data}/clenovia`);
}

const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email("Zadajte platný e-mail."),
  full_name: z.string().trim().max(120).default(""),
});

export type InviteState = { error?: string; ok?: string; link?: string; emailed?: boolean } | undefined;

/**
 * Pozvánka: 1) RPC create_invitation (overí, že som manažér, uloží hash tokenu),
 * 2) ak človek ešte nemá účet, Supabase mu pošle e-mail a založí profil;
 *    ak účet má, pozvánku uvidí po prihlásení na prehľade.
 * Odkaz sa manažérovi ukáže raz, aby ho mohol poslať aj inak (WhatsApp…).
 */
export async function inviteMember(groupId: string, _: InviteState, form: FormData): Promise<InviteState> {
  const parsed = inviteSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const roles = parseRoles(form.getAll("roles"));
  if (roles.length === 0) return { error: "Vyberte aspoň jednu úlohu." };

  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("create_invitation", {
    p_group: groupId,
    p_email: parsed.data.email,
    p_roles: roles,
    p_full_name: parsed.data.full_name,
  });
  if (error || !token) return { error: dbError(error) };

  const link = `${site()}/pozvanka/${token}`;
  const admin = createAdminClient();
  const { data: existing } = await admin.from("profiles").select("id").eq("email", parsed.data.email).maybeSingle();

  let emailed = false;
  if (!existing) {
    const { error: invErr } = await admin.auth.admin.inviteUserByEmail(parsed.data.email, {
      data: { full_name: parsed.data.full_name },
      redirectTo: `${site()}/auth/confirm?next=${encodeURIComponent(`/pozvanka/${token}`)}`,
    });
    if (invErr) console.error("inviteUserByEmail", invErr.code);
    emailed = !invErr;
  }

  revalidatePath(`/skupiny/${groupId}/clenovia`);
  return {
    ok: existing
      ? "Pozvánka je pripravená. Tento človek už má účet – uvidí ju po prihlásení, alebo mu pošli odkaz."
      : emailed
        ? `Pozvánka odišla na ${parsed.data.email}. Odkaz môžeš poslať aj inak:`
        : "Pozvánku sa nepodarilo poslať e-mailom. Pošli odkaz inak:",
    link,
    emailed,
  };
}

export async function revokeInvitation(groupId: string, invitationId: string): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.from("invitations").update({ status: "zrusena" }).eq("id", invitationId);
  if (error) return { error: dbError(error) };
  revalidatePath(`/skupiny/${groupId}/clenovia`);
  return { ok: "Pozvánka zrušená." };
}

export async function updateMemberRoles(groupId: string, userId: string, _: FormState, form: FormData): Promise<FormState> {
  const roles = parseRoles(form.getAll("roles"));
  if (roles.length === 0) return { error: "Člen musí mať aspoň jednu úlohu." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("group_members")
    .update({ roles })
    .eq("group_id", groupId)
    .eq("user_id", userId)
    .select("user_id");
  if (error) return { error: dbError(error) };
  if (!data?.length) return { error: "Úlohy môže meniť len manažér." };
  revalidatePath(`/skupiny/${groupId}`, "layout");
  return { ok: "Úlohy uložené." };
}

export async function removeMember(groupId: string, userId: string): Promise<FormState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("group_members").delete().eq("group_id", groupId).eq("user_id", userId).select("user_id");
  if (error) return { error: dbError(error) };
  if (!data?.length) return { error: "Člena môže odobrať len manažér." };
  revalidatePath(`/skupiny/${groupId}`, "layout");
  redirect(`/skupiny/${groupId}/clenovia`);
}

export async function acceptInvitation(token: string): Promise<FormState> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invitation", { p_token: token });
  if (error) return { error: dbError(error) };
  revalidatePath("/", "layout");
  redirect(`/skupiny/${data}`);
}

export async function acceptInvitationById(id: string): Promise<FormState> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invitation_by_id", { p_id: id });
  if (error) return { error: dbError(error) };
  revalidatePath("/", "layout");
  redirect(`/skupiny/${data}`);
}
