import { cookies } from "next/headers";
import { getGroupContext } from "@/lib/group";
import { rolesLabel } from "@/lib/roles";
import { GroupTabs } from "./tabs";
import { RememberGroup } from "./remember";

export default async function GroupLayout({ children, params }: { children: React.ReactNode; params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const { group, roles, isManager } = await getGroupContext(groupId);
  const last = (await cookies()).get("snura_group")?.value;
  return (
    <div className="flex flex-col gap-4">
      {last !== groupId && <RememberGroup groupId={groupId} />}
      <div className="px-1">
        <p className="text-sm text-muted">Tvoja úloha: {rolesLabel(roles)}</p>
        <h1 className="font-display text-2xl font-bold">{group.name}</h1>
      </div>
      <GroupTabs groupId={groupId} isManager={isManager} />
      {children}
    </div>
  );
}
