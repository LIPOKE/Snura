import { DocumentLinks } from "@/components/documents";
import { signedDocuments } from "@/lib/document-rows";
import { requireUser } from "@/lib/supabase/server";

export const metadata = { title: "Moje dokumenty" };

/** Zmluvy a podklady k faktúram prihláseného člena zo všetkých skupín. */
export default async function MyDocumentsPage() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase
    .from("documents")
    .select("id, user_id, type, role, status, file_name, storage_path, total_cents, created_at, groups(name)")
    .eq("user_id", user.id)
    .eq("status", "vytvoreny")
    .order("created_at", { ascending: false });
  const rows = await signedDocuments(supabase, data ?? [], new Map());
  const groupOf = new Map((data ?? []).map((d) => [d.id, d.groups?.name ?? ""]));
  return (
    <div className="flex flex-col gap-4">
      <div className="px-1">
        <h1 className="h1">Moje dokumenty</h1>
        <p className="mt-1 text-sm text-muted">Zmluvy a podklady k faktúram, ktoré ti pripravil manažér.</p>
      </div>
      {rows.length === 0 ? (
        <p className="px-1 text-sm text-muted">Zatiaľ tu nič nie je.</p>
      ) : (
        <DocumentLinks rows={rows.map((r) => ({ ...r, groupName: groupOf.get(r.id) }))} showName={false} />
      )}
    </div>
  );
}
