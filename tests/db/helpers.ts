import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

function loadEnv() {
  try {
    for (const line of readFileSync(".env.local", "utf8").split("\n")) {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
  } catch {
    /* CI dodá premenné inak */
  }
}
loadEnv();

export const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export const admin = createClient(url, service, { auth: { persistSession: false } });

const run = Date.now().toString(36);

export async function makeUser(name: string): Promise<{ id: string; email: string; db: SupabaseClient }> {
  const email = `${name}-${run}-${Math.random().toString(36).slice(2, 6)}@test.snura`;
  const password = "heslo-12345";
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  if (error) throw error;
  const db = createClient(url, anon, { auth: { persistSession: false } });
  const { error: e2 } = await db.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { id: data.user.id, email, db };
}

/** Pridá člena priamo (servisne) – testy pozvánok sú zvlášť. */
export async function addMember(groupId: string, userId: string, roles: string[]) {
  const { error } = await admin.from("group_members").insert({ group_id: groupId, user_id: userId, roles });
  if (error) throw error;
}
