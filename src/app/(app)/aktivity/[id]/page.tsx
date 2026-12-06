import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { isoToLocalInput } from "@/lib/time";
import { ActivityForm } from "../activity-form";

export const metadata = { title: "Aktivita" };

export default async function EditActivity({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: a } = await supabase.from("activities").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="h1 px-1">Upraviť aktivitu</h1>
      <ActivityForm id={a.id} defaults={{ title: a.title, starts_at: isoToLocalInput(a.starts_at), ends_at: isoToLocalInput(a.ends_at), note: a.note ?? "" }} />
    </div>
  );
}
