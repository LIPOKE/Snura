/**
 * Fáza 5 – pripomienky (generate_reminders) a RLS upozornení a push odberov.
 * Vyžaduje bežiaci lokálny Supabase.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { admin, addMember, makeUser } from "./helpers";

type U = Awaited<ReturnType<typeof makeUser>>;
let m: U, j: U, k: U, l: U;
let groupId: string, eventA: string, eventB: string;

async function propose(title: string, starts: string, people: string[]) {
  const { data, error } = await m.db.rpc("propose_event", { p_group: groupId, p_title: title, p_starts_at: starts, p_ends_at: null as unknown as string, p_participants: people });
  if (error) throw error;
  return data as string;
}

/** Spustí pravidlá v danom čase a vráti nové upozornenia len pre ľudí z tohto testu. */
async function run(now: string) {
  const { data, error } = await admin.rpc("generate_reminders", { p_now: now });
  if (error) throw error;
  const ids = [m.id, j.id, k.id, l.id];
  return (data ?? [])
    .filter((n: { user_id: string }) => ids.includes(n.user_id))
    .map((n: { user_id: string; kind: string }) => `${n.kind}:${[m, j, k, l].find((u) => u.id === n.user_id)!.email.split("-")[0]}`)
    .sort();
}

beforeAll(async () => {
  [m, j, k, l] = await Promise.all(["manazer5", "herec5", "herec5b", "hudobnik5"].map((n) => makeUser(n)));
  groupId = (await m.db.rpc("create_group", { p_name: "Fáza 5" })).data as string;
  await addMember(groupId, j.id, ["herec"]);
  await addMember(groupId, k.id, ["herec"]);
  await addMember(groupId, l.id, ["hudobnik"]);
  eventA = await propose("Návrh A", "2027-03-10T18:00:00Z", [m.id, j.id]);
  await admin.from("event_participants").update({ status: "potvrdil" }).eq("event_id", eventA).eq("user_id", m.id); // manažér potvrdí návrhom (akcia v aplikácii)
  await admin.from("event_participants").update({ asked_at: "2027-03-01T08:00:00Z" }).eq("event_id", eventA);
  eventB = await propose("Podujatie B", "2027-04-10T17:00:00Z", [m.id, j.id, k.id, l.id]);
  await admin.from("event_participants").update({ status: "potvrdil" }).eq("event_id", eventB).in("user_id", [m.id, j.id, l.id]);
  await admin.from("event_participants").update({ status: "odmietol" }).eq("event_id", eventB).eq("user_id", k.id);
  await admin.from("events").update({ status: "potvrdene" }).eq("id", eventB);
});

describe("pripomienky", () => {
  it("nepotvrdený termín: 1 a 2 dni po návrhu, každá raz", async () => {
    expect(await run("2027-03-01T20:00:00Z")).toEqual([]);
    expect(await run("2027-03-02T09:00:00Z")).toEqual(["termin:herec5"]);
    expect(await run("2027-03-02T15:00:00Z")).toEqual([]);
    expect(await run("2027-03-03T09:00:00Z")).toEqual(["termin:herec5"]);
    expect(await run("2027-03-06T09:00:00Z")).toEqual([]);
    const { data } = await admin.from("notifications").select("title, url").eq("user_id", j.id).eq("kind", "termin");
    expect(data).toHaveLength(2);
    expect(data?.[0]).toEqual({ title: "Potvrď termín: Návrh A", url: `/skupiny/${groupId}/podujatia/${eventA}` });
  });

  it("zmena termínu spustí pripomienky odznova", async () => {
    const before = (await admin.from("event_participants").select("asked_at").eq("event_id", eventA).eq("user_id", j.id).single()).data!.asked_at;
    await m.db.from("events").update({ starts_at: "2027-03-12T18:00:00Z" }).eq("id", eventA);
    const after = (await admin.from("event_participants").select("asked_at").eq("event_id", eventA).eq("user_id", j.id).single()).data!.asked_at;
    expect(after).not.toBe(before);
    expect(Math.abs(new Date(after).getTime() - Date.now())).toBeLessThan(60_000);
  });

  it("deň pred podujatím o 10:00 – účastníci okrem odmietnutých", async () => {
    expect(await run("2027-04-09T07:00:00Z")).toEqual([]); // 9:00 SK
    expect(await run("2027-04-09T08:30:00Z")).toEqual(["zajtra:herec5", "zajtra:hudobnik5", "zajtra:manazer5"]);
    expect(await run("2027-04-09T12:00:00Z")).toEqual([]);
  });

  it("2 dni po podujatí: cestovné (herec, manažér bez zadaného) a vyúčtovanie (manažér)", async () => {
    await admin.from("travel_claims").insert({ event_id: eventB, user_id: j.id, km: 100, consumption_l100: 6, fuel_price_cents: 150 });
    expect(await run("2027-04-11T09:00:00Z")).toEqual([]);
    expect(await run("2027-04-12T09:00:00Z")).toEqual(["cestovne:manazer5", "vyuctovanie:manazer5"]);
    expect(await run("2027-04-13T09:00:00Z")).toEqual([]);
  });

  it("pravidlá nespustí bežný člen", async () => {
    expect((await j.db.rpc("generate_reminders", { p_now: "2027-04-12T09:00:00Z" })).error).not.toBeNull();
  });
});

describe("oprávnenia upozornení a push odberov", () => {
  it("každý vidí a označuje len svoje upozornenia", async () => {
    const mine = await j.db.from("notifications").select("id, user_id");
    expect(mine.data?.length).toBeGreaterThan(0);
    expect(mine.data?.every((n) => n.user_id === j.id)).toBe(true);
    const id = mine.data![0].id;
    expect((await j.db.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id)).error).toBeNull();
    expect((await j.db.from("notifications").update({ title: "x" }).eq("id", id)).error).not.toBeNull();
    expect((await j.db.from("notifications").insert({ user_id: j.id, kind: "x", title: "x", dedupe_key: `x-${id}` })).error).not.toBeNull();
    const { data: other } = await k.db.from("notifications").select("id").eq("id", id);
    expect(other).toEqual([]);
  });

  it("push odber: len vlastný", async () => {
    const endpoint = `https://push.example.test/${j.id}`;
    expect((await j.db.from("push_subscriptions").insert({ endpoint, p256dh: "k", auth: "a" })).error).toBeNull();
    expect((await j.db.from("push_subscriptions").insert({ user_id: k.id, endpoint: `${endpoint}-k`, p256dh: "k", auth: "a" })).error).not.toBeNull();
    expect((await k.db.from("push_subscriptions").select("id").eq("endpoint", endpoint)).data).toEqual([]);
    expect((await j.db.from("push_subscriptions").insert({ endpoint: "http://nie-https", p256dh: "k", auth: "a" })).error).not.toBeNull();
  });
});
