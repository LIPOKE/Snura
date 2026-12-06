import type { Database } from "./database.types";

export type MemberRole = Database["public"]["Enums"]["member_role"];
export type EventStatus = Database["public"]["Enums"]["event_status"];
export type ParticipantStatus = Database["public"]["Enums"]["participant_status"];

export const ROLES: MemberRole[] = ["manazer", "herec", "produkcia", "hudobnik", "host"];

export const ROLE_LABEL: Record<MemberRole, string> = {
  manazer: "manažér",
  herec: "herec",
  produkcia: "produkcia",
  hudobnik: "hudobník",
  host: "hosť",
};

export const EVENT_STATUS_LABEL: Record<EventStatus, string> = {
  navrh: "Návrh – čaká na schválenie",
  potvrdene: "Potvrdené tímom",
  zazmluvnene: "Zazmluvnené",
  odohrane: "Odohrané",
  vyuctovane: "Vyúčtované",
  zrusene: "Zrušené",
};

export const PARTICIPANT_STATUS_LABEL: Record<ParticipantStatus, string> = {
  caka: "Čaká",
  potvrdil: "Potvrdil/-a",
  odmietol: "Nemôže",
};

/** Zrkadlí databázovú funkciu access_level (SPEC 5: pri viacerých úlohách platí vyššia). */
export function accessLevel(roles: readonly MemberRole[]): 0 | 1 | 2 | 3 {
  if (roles.includes("manazer")) return 3;
  if (roles.includes("herec")) return 2;
  return roles.length > 0 ? 1 : 0;
}

export function parseRoles(values: FormDataEntryValue[]): MemberRole[] {
  return [...new Set(values.map(String))].filter((r): r is MemberRole => (ROLES as string[]).includes(r));
}

export const rolesLabel = (roles: readonly MemberRole[]) => roles.map((r) => ROLE_LABEL[r]).join(", ");
