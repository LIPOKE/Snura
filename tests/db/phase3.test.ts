/**
 * Fáza 3 – oprávnenia financií, vyúčtovania, cestovného, výdavkov a bločkov (SPEC 5).
 * Vyžaduje bežiaci lokálny Supabase.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { admin, addMember, makeUser } from "./helpers";

type U = Awaited<ReturnType<typeof makeUser>>;
let manazer: U, herec: U, herec2: U, produkcia: U, cudzi: U;
let groupId: string;
let eventId: string;
let futureEventId: string;

async function propose(starts: string, participants: string[]) {
  const { data, error } = await manazer.db.rpc("propose_event", {
    p_group: groupId, p_title: "Stand-up Žilina", p_starts_at: starts, p_ends_at: null as unknown as string, p_participants: participants,
  });
  if (error) throw error;
  return data as string;
}

beforeAll(async () => {
  [manazer, herec, herec2, produkcia, cudzi] = await Promise.all(
    ["manazer3", "herec3", "herec3b", "produkcia3", "cudzi3"].map((n) => makeUser(n)),
  );
  groupId = (await manazer.db.rpc("create_group", { p_name: "Fáza 3" })).data as string;
  await addMember(groupId, herec.id, ["herec"]);
  await addMember(groupId, herec2.id, ["herec"]);
  await addMember(groupId, produkcia.id, ["produkcia"]);
  eventId = await propose("2026-11-20T19:00:00Z", [manazer.id, herec.id, herec2.id]);
  futureEventId = await propose("2099-01-01T19:00:00Z", [manazer.id, herec.id]);
  const { error } = await manazer.db.from("events").update({ production_user_id: produkcia.id, musician_name: "Kapela X" }).eq("id", eventId);
  if (error) throw error;
});

describe("financie podujatia", () => {
  it("manažér ich zadá, herec nie", async () => {
    const h = await herec.db.from("event_finance").insert({ event_id: eventId, cooperation: "70_30" });
    expect(h.error).not.toBeNull();
    const m = await manazer.db.from("event_finance").insert({
      event_id: eventId, cooperation: "70_30", ticket_seller: "my", musician_fee_cents: 25_000, guest_fee_cents: 15_000, production_fee_cents: 20_000, ads_cents: 12_000,
    });
    expect(m.error).toBeNull();
  });

  it("herec ich vidí, produkcia ani cudzí nie", async () => {
    expect((await herec.db.from("event_finance").select("ads_cents").eq("event_id", eventId)).data).toEqual([{ ads_cents: 12_000 }]);
    expect((await produkcia.db.from("event_finance").select("ads_cents").eq("event_id", eventId)).data).toEqual([]);
    expect((await cudzi.db.from("event_finance").select("ads_cents").eq("event_id", eventId)).data).toEqual([]);
  });

  it("produkcia vidí len svoj honorár", async () => {
    expect((await produkcia.db.rpc("my_event_fee", { p_event: eventId })).data).toEqual([{ role: "produkcia", fee_cents: 20_000 }]);
    expect((await herec.db.rpc("my_event_fee", { p_event: eventId })).data).toEqual([]);
    expect((await cudzi.db.rpc("my_event_fee", { p_event: eventId })).data).toEqual([]);
  });

  it("produkcia môže byť len člen skupiny", async () => {
    const { error } = await manazer.db.from("events").update({ production_user_id: cudzi.id }).eq("id", eventId);
    expect(error?.message).toMatch(/nie je členom/);
  });

  it("podpísaná zmluva → zazmluvnené, len ak je termín potvrdený", async () => {
    await manazer.db.from("events").update({ contract_status: "podpisana" }).eq("id", futureEventId);
    expect((await admin.from("events").select("status").eq("id", futureEventId).single()).data?.status).toBe("navrh");
    for (const u of [manazer, herec]) await u.db.from("event_participants").update({ status: "potvrdil" }).eq("event_id", futureEventId).eq("user_id", u.id);
    expect((await admin.from("events").select("status").eq("id", futureEventId).single()).data?.status).toBe("zazmluvnene");
    await manazer.db.from("events").update({ contract_status: "odoslana" }).eq("id", futureEventId);
    expect((await admin.from("events").select("status").eq("id", futureEventId).single()).data?.status).toBe("potvrdene");
  });
});

describe("cestovné", () => {
  it("herec si zadá svoje, nie cudzie", async () => {
    expect((await herec.db.from("travel_claims").insert({ event_id: eventId, user_id: herec.id, km: 400, consumption_l100: 6.5, fuel_price_cents: 155 })).error).toBeNull();
    expect((await herec.db.from("travel_claims").insert({ event_id: eventId, user_id: herec2.id, km: 1, consumption_l100: 5, fuel_price_cents: 150 })).error).not.toBeNull();
  });

  it("manažér zadá za herca, ale nie za produkciu; produkcia si nezadá", async () => {
    expect((await manazer.db.from("travel_claims").insert({ event_id: eventId, user_id: herec2.id, km: 400, consumption_l100: 5.2, fuel_price_cents: 149 })).error).toBeNull();
    expect((await manazer.db.from("travel_claims").insert({ event_id: eventId, user_id: produkcia.id, km: 10, consumption_l100: 5, fuel_price_cents: 150 })).error?.message).toMatch(/len herec alebo manažér/);
    expect((await produkcia.db.from("travel_claims").insert({ event_id: eventId, user_id: produkcia.id, km: 10, consumption_l100: 5, fuel_price_cents: 150 })).error).not.toBeNull();
  });

  it("produkcia cestovné ostatných nevidí", async () => {
    expect((await produkcia.db.from("travel_claims").select("km").eq("event_id", eventId)).data).toEqual([]);
    expect((await herec2.db.from("travel_claims").select("km").eq("event_id", eventId)).data).toHaveLength(2);
  });
});

describe("výdavky a bločky", () => {
  let prodExpense: string, herecExpense: string;

  it("každý člen zadá vlastný výdavok; z budgetu len manažér", async () => {
    const p = await produkcia.db.from("expenses").insert({ group_id: groupId, event_id: eventId, item: "Káble", category: "technika", amount_cents: 6_500, paid_by: produkcia.id }).select("id").single();
    expect(p.error).toBeNull();
    prodExpense = p.data!.id;
    const h = await herec.db.from("expenses").insert({ group_id: groupId, event_id: eventId, item: "Ubytovanie", category: "ubytovanie", amount_cents: 18_000, paid_by: herec.id }).select("id").single();
    herecExpense = h.data!.id;
    expect((await herec.db.from("expenses").insert({ group_id: groupId, event_id: eventId, item: "X", amount_cents: 100, paid_by: null })).error).not.toBeNull();
    expect((await herec.db.from("expenses").insert({ group_id: groupId, event_id: eventId, item: "X", amount_cents: 100, paid_by: herec2.id })).error).not.toBeNull();
    expect((await manazer.db.from("expenses").insert({ group_id: groupId, event_id: eventId, item: "Plagáty", category: "propagacia", amount_cents: 2_000, paid_by: null })).error).toBeNull();
  });

  it("produkcia vidí len svoje výdavky, herec všetky", async () => {
    expect((await produkcia.db.from("expenses").select("id").eq("event_id", eventId)).data?.map((r) => r.id)).toEqual([prodExpense]);
    expect((await herec2.db.from("expenses").select("id").eq("event_id", eventId)).data).toHaveLength(3);
    expect((await cudzi.db.from("expenses").select("id").eq("event_id", eventId)).data).toEqual([]);
  });

  it("preplatenie označí len manažér", async () => {
    await herec.db.from("expenses").update({ reimbursed_at: new Date().toISOString() }).eq("id", herecExpense);
    expect((await admin.from("expenses").select("reimbursed_at").eq("id", herecExpense).single()).data?.reimbursed_at).toBeNull();
  });

  it("bloček: nahrá autor, číta kto vidí výdavok", async () => {
    const path = `${groupId}/${prodExpense}/blocek.pdf`;
    const file = new Blob(["%PDF-1.4 test"], { type: "application/pdf" });
    expect((await produkcia.db.storage.from("receipts").upload(path, file)).error).toBeNull();
    expect((await produkcia.db.storage.from("receipts").upload(`${groupId}/${herecExpense}/x.pdf`, file)).error).not.toBeNull();
    expect((await herec.db.storage.from("receipts").download(path)).error).toBeNull();
    expect((await cudzi.db.storage.from("receipts").download(path)).error).not.toBeNull();
  });
});

describe("vyúčtovanie a uzavretie", () => {
  it("príjmy zadá len manažér; herec ich vidí, produkcia nie", async () => {
    expect((await herec.db.from("event_settlements").insert({ event_id: eventId, revenue_cents: 1 })).error).not.toBeNull();
    expect((await manazer.db.from("event_settlements").insert({ event_id: eventId, revenue_cents: 270_000, ticketing_cents: 13_500, tickets_sold: 180 })).error).toBeNull();
    expect((await herec.db.from("event_settlements").select("revenue_cents").eq("event_id", eventId)).data).toEqual([{ revenue_cents: 270_000 }]);
    expect((await produkcia.db.from("event_settlements").select("revenue_cents").eq("event_id", eventId)).data).toEqual([]);
  });

  it("uložením po termíne je podujatie odohrané", async () => {
    expect((await admin.from("events").select("status").eq("id", eventId).single()).data?.status).toBe("navrh");
    // (podujatie ešte nemá potvrdenia → ostáva návrh; potvrdíme a uložíme znova)
    for (const u of [manazer, herec, herec2]) await u.db.from("event_participants").update({ status: "potvrdil" }).eq("event_id", eventId).eq("user_id", u.id);
    await manazer.db.from("event_settlements").update({ tickets_sold: 180 }).eq("event_id", eventId);
    expect((await admin.from("events").select("status").eq("id", eventId).single()).data?.status).toBe("odohrane");
  });

  it("closed_at sa nedá nastaviť priamo", async () => {
    const { error } = await manazer.db.from("event_settlements").update({ closed_at: new Date().toISOString() } as never).eq("event_id", eventId);
    expect(error).not.toBeNull();
  });

  it("herec neuzavrie; budúce podujatie sa neuzavrie", async () => {
    const args = { p_event: eventId, p_result: {}, p_payouts: [], p_remainder_cents: 0 };
    expect((await herec.db.rpc("close_settlement", args)).error?.message).toMatch(/len manažér/);
    await manazer.db.from("event_settlements").insert({ event_id: futureEventId, revenue_cents: 1 });
    expect((await manazer.db.rpc("close_settlement", { ...args, p_event: futureEventId })).error?.message).toMatch(/neodohralo/);
  });

  it("uzavretie uloží výplaty, zvyšok do budgetu a zamkne údaje", async () => {
    const { error } = await manazer.db.rpc("close_settlement", {
      p_event: eventId,
      p_result: { profitCents: 61_871 },
      p_payouts: [{ userId: herec.id, shareCents: 15_000, travelCents: 8_030, payoutCents: 23_030 }],
      p_remainder_cents: 1_871,
    });
    expect(error).toBeNull();
    expect((await admin.from("events").select("status").eq("id", eventId).single()).data?.status).toBe("vyuctovane");
    expect((await herec.db.from("budget_ledger").select("type, amount_cents").eq("event_id", eventId)).data).toEqual([{ type: "zvysok", amount_cents: 1_871 }]);
    expect((await produkcia.db.from("budget_ledger").select("id").eq("group_id", groupId)).data).toEqual([]);
    expect((await herec.db.from("event_payouts").select("payout_cents").eq("event_id", eventId)).data).toEqual([{ payout_cents: 23_030 }]);

    expect((await herec.db.from("travel_claims").update({ km: 999 }).eq("event_id", eventId).eq("user_id", herec.id)).error?.message).toMatch(/uzavreté/);
    expect((await manazer.db.from("event_settlements").update({ revenue_cents: 1 }).eq("event_id", eventId)).error?.message).toMatch(/uzavreté/);
    expect((await manazer.db.from("event_finance").update({ ads_cents: 1 }).eq("event_id", eventId)).error?.message).toMatch(/uzavreté/);
    expect((await manazer.db.from("expenses").update({ amount_cents: 1 }).eq("item", "Ubytovanie").eq("group_id", groupId)).error?.message).toMatch(/uzavreté/);
  });

  it("vyúčtované podujatie sa nedá zrušiť", async () => {
    const { error } = await manazer.db.from("events").update({ status: "zrusene" }).eq("id", eventId);
    expect(error?.message).toMatch(/nedá zrušiť/);
    expect((await admin.from("events").select("status").eq("id", eventId).single()).data?.status).toBe("vyuctovane");
  });

  it("po uzavretí sa dá výdavok preplatiť", async () => {
    const { data, error } = await manazer.db.from("expenses").update({ reimbursed_at: new Date().toISOString() }).eq("item", "Ubytovanie").eq("group_id", groupId).select("reimbursed_by");
    expect(error).toBeNull();
    expect(data?.[0].reimbursed_by).toBe(manazer.id);
  });

  it("ručný zápis zvyšku do budgetu nie je dovolený", async () => {
    expect((await manazer.db.from("budget_ledger").insert({ group_id: groupId, type: "zvysok", amount_cents: 1_000_000 })).error).not.toBeNull();
  });

  it("znovuotvorenie zruší zápis v budgete a výplaty", async () => {
    expect((await herec.db.rpc("reopen_settlement", { p_event: eventId })).error).not.toBeNull();
    expect((await manazer.db.rpc("reopen_settlement", { p_event: eventId })).error).toBeNull();
    expect((await admin.from("budget_ledger").select("id").eq("event_id", eventId)).data).toEqual([]);
    expect((await admin.from("event_payouts").select("user_id").eq("event_id", eventId)).data).toEqual([]);
    expect((await admin.from("events").select("status").eq("id", eventId).single()).data?.status).toBe("odohrane");
    expect((await herec.db.from("travel_claims").update({ km: 410 }).eq("event_id", eventId).eq("user_id", herec.id)).error).toBeNull();
  });
});

describe("odber kalendára", () => {
  it("token sa vráti raz, v DB je len hash", async () => {
    const { data: token } = await herec.db.rpc("rotate_calendar_feed");
    expect(token).toMatch(/^[0-9a-f]{48}$/);
    const row = (await herec.db.from("calendar_feeds").select("token_hash").single()).data;
    expect(row?.token_hash).not.toBe(token);
    expect((await cudzi.db.from("calendar_feeds").select("user_id").eq("user_id", herec.id)).data).toEqual([]);
  });
});
