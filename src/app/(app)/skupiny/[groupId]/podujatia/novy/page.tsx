import { notFound } from "next/navigation";
import { checkConflicts, proposeEvent } from "@/lib/actions/events";
import { getGroupContext, getMembers } from "@/lib/group";
import { rolesLabel } from "@/lib/roles";
import { dayKey } from "@/lib/time";
import { EventForm } from "../event-form";

export const metadata = { title: "Navrhnúť podujatie" };

export default async function NewEventPage({ params, searchParams }: { params: Promise<{ groupId: string }>; searchParams: Promise<{ d?: string; t?: string }> }) {
  const { groupId } = await params;
  const { d, t } = await searchParams;
  const { isManager } = await getGroupContext(groupId);
  if (!isManager) notFound();
  const members = await getMembers(groupId);
  const date = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : dayKey(new Date(Date.now() + 7 * 86_400_000));

  return (
    <div className="flex flex-col gap-4">
      <h2 className="h2 px-1">Navrhnúť podujatie</h2>
      <p className="px-1 text-sm text-muted">
        Vybraní členovia dostanú termín na schválenie. Keď potvrdia všetci, podujatie bude potvrdené. Za seba ho potvrdíš návrhom.
      </p>
      <EventForm
        action={proposeEvent.bind(null, groupId)}
        defaults={{ title: "", type: "vystupenie", date, start: t && /^\d{2}:\d{2}$/.test(t) ? t : "19:30", end: "", city: "", note: "" }}
        members={members.map((m) => ({
          id: m.user_id,
          name: m.profiles?.full_name || m.profiles?.email || "Člen",
          roles: rolesLabel(m.roles),
          // predvolene manažér a herci (schválené v pláne)
          checked: m.roles.includes("manazer") || m.roles.includes("herec"),
        }))}
        submitLabel="Poslať na schválenie"
        check={checkConflicts.bind(null, groupId)}
      />
    </div>
  );
}
