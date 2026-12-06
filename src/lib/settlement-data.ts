import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { MemberRole } from "@/lib/roles";
import type { SettlementInput } from "@/lib/settlement";

type DB = SupabaseClient<Database>;

/**
 * Načíta všetko k vyúčtovaniu podujatia (cez RLS klienta – kto nemá prístup, dostane null).
 * Delenie (SPEC 6.4, rozhodnutie k SPEC 11): manažér a herci, ktorí na podujatí potvrdili účasť.
 */
export async function loadSettlementData(supabase: DB, eventId: string) {
  const { data: event } = await supabase
    .from("events")
    .select("id, group_id, title, starts_at, ends_at, city, venue, status, musician_user_id, musician_name, guest_user_id, guest_name, production_user_id")
    .eq("id", eventId)
    .maybeSingle();
  if (!event) return null;

  const [finance, settlement, travel, expenses, participants, members] = await Promise.all([
    supabase.from("event_finance").select("*").eq("event_id", eventId).maybeSingle(),
    supabase.from("event_settlements").select("*").eq("event_id", eventId).maybeSingle(),
    supabase.from("travel_claims").select("*").eq("event_id", eventId),
    supabase
      .from("expenses")
      .select("id, item, category, amount_cents, paid_by, receipt_path, reimbursed_at, created_by, created_at")
      .eq("event_id", eventId)
      .order("created_at"),
    supabase.from("event_participants").select("user_id, status").eq("event_id", eventId),
    supabase.from("group_members").select("user_id, roles, profiles(full_name, email)").eq("group_id", event.group_id),
  ]);

  const memberList = (members.data ?? []).map((m) => ({
    userId: m.user_id,
    roles: m.roles as MemberRole[],
    name: m.profiles?.full_name || m.profiles?.email || "Člen",
  }));
  const rolesOf = new Map(memberList.map((m) => [m.userId, m.roles]));
  const nameOf = new Map(memberList.map((m) => [m.userId, m.name]));

  const splitUserIds = (participants.data ?? [])
    .filter((p) => p.status === "potvrdil")
    .map((p) => p.user_id)
    .filter((id) => (rolesOf.get(id) ?? []).some((r) => r === "manazer" || r === "herec"));

  const travelRows = travel.data ?? [];
  const expenseRows = expenses.data ?? [];

  const fin = finance.data;
  const st = settlement.data;
  const input: SettlementInput | null =
    fin?.cooperation != null
      ? {
          cooperation: fin.cooperation,
          rentOrFixedCents: fin.rent_or_fixed_cents,
          ticketSeller: fin.ticket_seller,
          ticketingShared: fin.ticketing_shared,
          revenueCents: st?.revenue_cents ?? 0,
          ticketingCents: st?.ticketing_cents ?? 0,
          adsCents: fin.ads_cents,
          musicianFeeCents: fin.musician_fee_cents,
          guestFeeCents: fin.guest_fee_cents,
          productionFeeCents: fin.production_fee_cents,
          travel: travelRows.map((t) => ({
            userId: t.user_id,
            km: t.km,
            consumptionL100: Number(t.consumption_l100),
            fuelPriceCents: t.fuel_price_cents,
          })),
          otherExpensesCents: expenseRows.reduce((s, e) => s + e.amount_cents, 0),
          splitUserIds,
        }
      : null;

  return {
    event,
    finance: fin,
    settlement: st,
    travel: travelRows,
    expenses: expenseRows,
    members: memberList,
    nameOf,
    splitUserIds,
    input,
    closed: Boolean(st?.closed_at),
  };
}
