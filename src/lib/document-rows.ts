import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import type { DocRow } from "@/components/documents";

type Row = {
  id: string; user_id: string; type: "zmluva" | "podklad_faktura"; role: string; status: string; file_name: string;
  storage_path: string | null; total_cents: number; created_at: string;
};

/** Doplní podpísané odkazy na stiahnutie (platné 10 minút). */
export async function signedDocuments(db: SupabaseClient<Database>, rows: Row[], nameOf: Map<string, string>): Promise<DocRow[]> {
  const paths = rows.map((r) => r.storage_path).filter((p): p is string => Boolean(p));
  const { data } = paths.length ? await db.storage.from("documents").createSignedUrls(paths, 600, { download: true }) : { data: [] };
  const urlOf = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  return rows.map((r) => ({
    id: r.id,
    name: nameOf.get(r.user_id) ?? "Člen",
    type: r.type,
    role: r.role,
    fileName: r.file_name,
    totalCents: r.total_cents,
    createdAt: r.created_at,
    url: r.storage_path ? (urlOf.get(r.storage_path) ?? null) : null,
  }));
}
