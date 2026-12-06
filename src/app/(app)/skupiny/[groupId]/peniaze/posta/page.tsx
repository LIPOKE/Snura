import { notFound } from "next/navigation";
import { getGroupContext, getMembers } from "@/lib/group";
import { signedDocuments } from "@/lib/document-rows";
import { formatShortDate } from "@/lib/format";
import { OutboxItem } from "./outbox-item";

export const metadata = { title: "Na odoslanie" };

/** Pripravené e-maily s prílohami – manažér ich posiela sám, kým nie je prepojená odosielacia služba. */
export default async function OutboxPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const { supabase, isManager } = await getGroupContext(groupId);
  if (!isManager) notFound();
  const [{ data: mails }, members] = await Promise.all([
    supabase.from("outbox").select("id, user_id, to_email, subject, body, document_ids, created_at, sent_at").eq("group_id", groupId).is("cancelled_at", null).order("created_at", { ascending: false }).limit(100),
    getMembers(groupId),
  ]);
  const nameOf = new Map(members.map((m) => [m.user_id, m.profiles?.full_name || m.profiles?.email || "Člen"]));
  const docIds = [...new Set((mails ?? []).flatMap((m) => m.document_ids))];
  const { data: docRows } = docIds.length
    ? await supabase.from("documents").select("id, user_id, type, role, status, file_name, storage_path, total_cents, created_at").in("id", docIds)
    : { data: [] };
  const docs = await signedDocuments(supabase, docRows ?? [], nameOf);
  const docOf = new Map(docs.map((d) => [d.id, d]));
  const toItem = (m: NonNullable<typeof mails>[number]) => ({
    id: m.id,
    name: nameOf.get(m.user_id) ?? "Člen",
    to: m.to_email,
    subject: m.subject,
    body: m.body,
    created: formatShortDate(m.created_at),
    sent: m.sent_at ? formatShortDate(m.sent_at) : null,
    attachments: m.document_ids.map((id) => docOf.get(id)).filter((d) => d !== undefined).map((d) => ({ name: d.fileName, url: d.url })),
  });
  const unsent = (mails ?? []).filter((m) => !m.sent_at).map(toItem);
  const sent = (mails ?? []).filter((m) => m.sent_at).map(toItem);

  return (
    <div className="flex flex-col gap-4">
      <p className="px-1 text-sm text-muted">
        E-maily zatiaľ posielaš sám: otvor ho v mailovej aplikácii (adresát, predmet a text sa predvyplnia), pripoj stiahnuté prílohy a
        potom ho označ ako odoslaný.
      </p>
      <section className="flex flex-col gap-3" aria-label="Neodoslané">
        <h3 className="h2 px-1">Neodoslané ({unsent.length})</h3>
        {unsent.length === 0 && <p className="px-1 text-sm text-muted">Všetko je odoslané.</p>}
        {unsent.map((m) => <OutboxItem key={m.id} groupId={groupId} mail={m} />)}
      </section>
      {sent.length > 0 && (
        <details className="flex flex-col gap-3">
          <summary className="h2 cursor-pointer px-1">Odoslané ({sent.length})</summary>
          <div className="mt-3 flex flex-col gap-3">{sent.map((m) => <OutboxItem key={m.id} groupId={groupId} mail={m} />)}</div>
        </details>
      )}
    </div>
  );
}
