import { notFound } from "next/navigation";
import { updateEvent } from "@/lib/actions/events";
import { getGroupContext } from "@/lib/group";
import { isoToLocalInput } from "@/lib/time";
import { EventForm } from "../../event-form";

export const metadata = { title: "Upraviť podujatie" };

export default async function EditEventPage({ params }: { params: Promise<{ groupId: string; eventId: string }> }) {
  const { groupId, eventId } = await params;
  const { supabase, isManager } = await getGroupContext(groupId);
  if (!isManager) notFound();
  const { data: e } = await supabase.from("events").select("*").eq("id", eventId).eq("group_id", groupId).maybeSingle();
  if (!e) notFound();
  const s = isoToLocalInput(e.starts_at);
  return (
    <div className="flex flex-col gap-4">
      <h2 className="h2 px-1">Upraviť podujatie</h2>
      <p className="px-1 text-sm text-muted">Ak zmeníš dátum alebo čas, všetci účastníci musia termín potvrdiť znova.</p>
      <EventForm
        action={updateEvent.bind(null, groupId, eventId)}
        defaults={{
          title: e.title,
          type: e.type,
          date: s.slice(0, 10),
          start: s.slice(11),
          end: e.ends_at ? isoToLocalInput(e.ends_at).slice(11) : "",
          city: e.city ?? "",
          note: e.note ?? "",
        }}
        submitLabel="Uložiť zmeny"
      />
    </div>
  );
}
