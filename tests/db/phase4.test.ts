/**
 * Fáza 4 – zrušenie s nákladmi, mesačné vyúčtovanie, predlohy, dokumenty, pošta (SPEC 4, 5, 7, 8).
 * Vyžaduje bežiaci lokálny Supabase.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { admin, addMember, makeUser } from "./helpers";

type U = Awaited<ReturnType<typeof makeUser>>;
let manazer: U, herec: U, herec2: U, hudobnik: U, cudzi: U;
let groupId: string;
let playedId: string; // október, vyúčtuje sa
let cancelId: string; // október, zruší sa
let septId: string | undefined; // september, ostane otvorené
const OCT = "2026-10-01";
const SEP = "2026-09-01";

async function propose(starts: string, participants: string[]) {
  const { data, error } = await manazer.db.rpc("propose_event", {
    p_group: groupId, p_title: "Stand-up Nitra", p_starts_at: starts, p_ends_at: null as unknown as string, p_participants: participants,
  });
  if (error) throw error;
  return data as string;
}

async function settle(eventId: string) {
  await manazer.db.from("event_settlements").insert({ event_id: eventId, revenue_cents: 100_000 });
  const { error } = await manazer.db.rpc("close_settlement", {
    p_event: eventId, p_result: {}, p_payouts: [{ userId: herec.id, shareCents: 10_000, travelCents: 500, payoutCents: 10_500 }], p_remainder_cents: 0,
  });
  if (error) throw error;
}

beforeAll(async () => {
  [manazer, herec, herec2, hudobnik, cudzi] = await Promise.all(["manazer4", "herec4", "herec4b", "hudobnik4", "cudzi4"].map((n) => makeUser(n)));
  groupId = (await manazer.db.rpc("create_group", { p_name: "Fáza 4" })).data as string;
  await addMember(groupId, herec.id, ["herec"]);
  await addMember(groupId, herec2.id, ["herec"]);
  await addMember(groupId, hudobnik.id, ["hudobnik"]);
  playedId = await propose("2026-10-10T18:00:00Z", [manazer.id, herec.id]);
  cancelId = await propose("2026-10-20T18:00:00Z", [manazer.id, herec.id]);
  septId = await propose("2026-09-30T21:30:00Z", [manazer.id]); // 30.9. 23:30 SK → september
});

describe("zrušenie podujatia s nákladmi", () => {
  it("herec neruší; cudzí výdavok sa nedá potvrdiť", async () => {
    expect((await herec.db.rpc("cancel_event", { p_event: cancelId, p_expense_ids: [] })).error).not.toBeNull();
    const other = await herec.db.from("expenses").insert({ group_id: groupId, event_id: playedId, item: "Iné", amount_cents: 100, paid_by: herec.id, created_by: herec.id }).select("id").single();
    expect((await manazer.db.rpc("cancel_event", { p_event: cancelId, p_expense_ids: [other.data!.id] })).error?.message).toMatch(/nepatrí/);
  });

  it("potvrdené výdavky idú do budgetu ako mínus", async () => {
    const a = await herec.db.from("expenses").insert({ group_id: groupId, event_id: cancelId, item: "Plagáty", amount_cents: 5_000, paid_by: herec.id, created_by: herec.id }).select("id").single();
    const b = await manazer.db.from("expenses").insert({ group_id: groupId, event_id: cancelId, item: "Záloha sála", amount_cents: 3_000, paid_by: null, created_by: manazer.id }).select("id").single();
    await herec.db.from("expenses").insert({ group_id: groupId, event_id: cancelId, item: "Nepotvrdené", amount_cents: 999, paid_by: herec.id, created_by: herec.id });
    const { data, error } = await manazer.db.rpc("cancel_event", { p_event: cancelId, p_expense_ids: [a.data!.id, b.data!.id] });
    expect(error).toBeNull();
    expect(data).toBe(8_000);
    expect((await admin.from("events").select("status").eq("id", cancelId).single()).data?.status).toBe("zrusene");
    expect((await herec.db.from("budget_ledger").select("type, amount_cents, entry_date").eq("event_id", cancelId)).data).toEqual([
      { type: "zrusene", amount_cents: -8_000, entry_date: "2026-10-20" },
    ]);
    expect((await manazer.db.rpc("cancel_event", { p_event: cancelId })).error?.message).toMatch(/už zrušené/);
  });
});

describe("mesačné vyúčtovanie", () => {
  it("nedá sa uzavrieť, kým nie sú podujatia vyúčtované; herec neuzatvára", async () => {
    expect((await manazer.db.rpc("close_month", { p_group: groupId, p_month: OCT })).error?.message).toMatch(/nevyúčtované/);
    await settle(playedId);
    expect((await herec.db.rpc("close_month", { p_group: groupId, p_month: OCT })).error).not.toBeNull();
    expect((await manazer.db.rpc("close_month", { p_group: groupId, p_month: SEP })).error?.message).toMatch(/nevyúčtované podujatia \(1\)/);
  });

  it("uzavretie mesiaca; vidí ho herec, nie hudobník", async () => {
    expect((await manazer.db.rpc("close_month", { p_group: groupId, p_month: OCT })).error).toBeNull();
    expect((await herec.db.from("monthly_settlements").select("month").eq("group_id", groupId)).data).toEqual([{ month: OCT }]);
    expect((await hudobnik.db.from("monthly_settlements").select("month").eq("group_id", groupId)).data).toEqual([]);
    expect((await manazer.db.from("monthly_settlements").insert({ group_id: groupId, month: SEP })).error).not.toBeNull();
  });

  it("v uzavretom mesiaci sa vyúčtovanie podujatia nedá znova otvoriť", async () => {
    expect((await manazer.db.rpc("reopen_settlement", { p_event: playedId })).error?.message).toMatch(/Mesiac je uzavretý/);
  });
});

describe("predlohy zmlúv", () => {
  it("nahráva a vidí len manažér; verzie idú za sebou", async () => {
    expect((await herec.db.from("contract_templates").insert({ group_id: groupId, file_name: "x.docx", version: 0 })).error).not.toBeNull();
    const t1 = await manazer.db.from("contract_templates").insert({ group_id: groupId, file_name: "zmluva.docx", version: 0 }).select("version, uploaded_by").single();
    const t2 = await manazer.db.from("contract_templates").insert({ group_id: groupId, file_name: "zmluva2.docx", version: 99 }).select("version").single();
    expect(t1.data).toEqual({ version: 1, uploaded_by: manazer.id });
    expect(t2.data?.version).toBe(2);
    expect((await herec.db.from("contract_templates").select("id").eq("group_id", groupId)).data).toEqual([]);
    const up = await herec.db.storage.from("templates").upload(`${groupId}/x.docx`, new Blob(["x"]), { contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    expect(up.error).not.toBeNull();
  });
});

describe("dokumenty a pošta", () => {
  let docId: string;

  it("dokument vytvára manažér; len členovi skupiny", async () => {
    const bad = await herec.db.from("documents").insert({ group_id: groupId, user_id: herec.id, type: "zmluva", role: "mesacne", period: OCT, total_cents: 1, file_name: "a.docx" });
    expect(bad.error).not.toBeNull();
    const out = await manazer.db.from("documents").insert({ group_id: groupId, user_id: cudzi.id, type: "zmluva", role: "mesacne", period: OCT, total_cents: 1, file_name: "a.docx" });
    expect(out.error?.message).toMatch(/členovi/);
    const ok = await manazer.db
      .from("documents")
      .insert({ group_id: groupId, user_id: herec.id, type: "zmluva", role: "mesacne", period: OCT, total_cents: 10_500, file_name: "zmluva-2026-10.docx", items: [{ podujatie: "Stand-up Nitra" }] })
      .select("id")
      .single();
    expect(ok.error).toBeNull();
    docId = ok.data!.id;
    const dup = await manazer.db.from("documents").insert({ group_id: groupId, user_id: herec.id, type: "zmluva", role: "mesacne", period: OCT, total_cents: 1, file_name: "b.docx" });
    expect(dup.error).not.toBeNull();
  });

  it("dokument a súbor vidí vlastník a manažér, iný herec nie", async () => {
    const path = `${groupId}/${docId}/zmluva.docx`;
    const up = await manazer.db.storage.from("documents").upload(path, new Blob(["docx"], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), { contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    expect(up.error).toBeNull();
    expect((await manazer.db.from("documents").update({ storage_path: path }).eq("id", docId)).error).toBeNull();
    expect((await manazer.db.from("documents").update({ total_cents: 1 }).eq("id", docId)).error).not.toBeNull();

    expect((await herec.db.from("documents").select("total_cents").eq("id", docId)).data).toEqual([{ total_cents: 10_500 }]);
    expect((await herec2.db.from("documents").select("id").eq("id", docId)).data).toEqual([]);
    expect((await herec.db.storage.from("documents").download(path)).error).toBeNull();
    expect((await herec2.db.storage.from("documents").download(path)).error).not.toBeNull();
    expect((await herec2.db.storage.from("documents").upload(`${groupId}/${docId}/iny.pdf`, new Blob(["x"]), { contentType: "application/pdf" })).error).not.toBeNull();
  });

  it("pošta na odoslanie: len manažér; odoslanie sa podpíše", async () => {
    const o = await manazer.db
      .from("outbox")
      .insert({ group_id: groupId, user_id: herec.id, to_email: herec.email, subject: "Zmluva", body: "Ahoj", document_ids: [docId] })
      .select("id")
      .single();
    expect(o.error).toBeNull();
    expect((await herec.db.from("outbox").select("id").eq("group_id", groupId)).data).toEqual([]);
    expect((await herec.db.from("outbox").insert({ group_id: groupId, user_id: herec.id, to_email: "x@y.sk", subject: "s", body: "b" })).error).not.toBeNull();
    expect((await manazer.db.from("outbox").update({ body: "iné" }).eq("id", o.data!.id)).error).not.toBeNull();
    const sent = await manazer.db.from("outbox").update({ sent_at: new Date().toISOString() }).eq("id", o.data!.id).select("sent_by").single();
    expect(sent.data?.sent_by).toBe(manazer.id);
  });

  it("znovuotvorenie mesiaca zruší mesačné dokumenty a neodoslanú poštu", async () => {
    const pending = await manazer.db
      .from("outbox")
      .insert({ group_id: groupId, user_id: herec.id, to_email: herec.email, subject: "Zmluva 2", body: "Ahoj", document_ids: [docId] })
      .select("id")
      .single();
    expect((await herec.db.rpc("reopen_month", { p_group: groupId, p_month: OCT })).error).not.toBeNull();
    expect((await manazer.db.rpc("reopen_month", { p_group: groupId, p_month: OCT })).error).toBeNull();
    expect((await admin.from("documents").select("status").eq("id", docId).single()).data?.status).toBe("zruseny");
    expect((await admin.from("outbox").select("cancelled_at").eq("id", pending.data!.id).single()).data?.cancelled_at).not.toBeNull();
    expect((await admin.from("monthly_settlements").select("month").eq("group_id", groupId)).data).toEqual([]);
    expect((await manazer.db.rpc("reopen_settlement", { p_event: playedId })).error).toBeNull();
  });
});

describe("údaje objednávateľa", () => {
  it("mení ich manažér, nie herec", async () => {
    await herec.db.from("groups").update({ billing_name: "Hack s.r.o." }).eq("id", groupId);
    await manazer.db.from("groups").update({ billing_name: "Šnúra s.r.o.", billing_ico: "12345678" }).eq("id", groupId);
    expect((await herec.db.from("groups").select("billing_name").eq("id", groupId).single()).data?.billing_name).toBe("Šnúra s.r.o.");
  });
});

void septId;
