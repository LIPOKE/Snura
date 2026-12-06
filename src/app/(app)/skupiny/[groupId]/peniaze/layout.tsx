import { notFound } from "next/navigation";
import { getGroupContext } from "@/lib/group";
import { MoneyTabs } from "./tabs";

/** Peniaze: mesačné vyúčtovanie a budget (manažér a herci, SPEC 5); predlohy a pošta len manažér. */
export default async function MoneyLayout({ children, params }: { children: React.ReactNode; params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const { supabase, level, isManager } = await getGroupContext(groupId);
  if (level < 2) notFound();
  const { count } = isManager
    ? await supabase.from("outbox").select("id", { count: "exact", head: true }).eq("group_id", groupId).is("sent_at", null).is("cancelled_at", null)
    : { count: 0 };
  return (
    <div className="flex flex-col gap-4">
      <MoneyTabs groupId={groupId} isManager={isManager} unsent={count ?? 0} />
      {children}
    </div>
  );
}
