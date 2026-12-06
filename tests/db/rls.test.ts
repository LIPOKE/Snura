/**
 * Testy oprávnení (SPEC časť 5) priamo proti databáze s RLS.
 * Vyžadujú bežiaci lokálny Supabase: `npx supabase start`.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { admin, addMember, makeUser } from "./helpers";

type U = Awaited<ReturnType<typeof makeUser>>;

let manazer: U, herec: U, herec2: U, produkcia: U, cudzi: U;
let groupId: string;

beforeAll(async () => {
  [manazer, herec, herec2, produkcia, cudzi] = await Promise.all([
    makeUser("manazer"),
    makeUser("herec"),
    makeUser("herec2"),
    makeUser("produkcia"),
    makeUser("cudzi"),
  ]);
  const { data, error } = await manazer.db.rpc("create_group", { p_name: "Test turné" });
  if (error) throw error;
  groupId = data as string;
  await addMember(groupId, herec.id, ["herec"]);
  await addMember(groupId, herec2.id, ["herec"]);
  await addMember(groupId, produkcia.id, ["produkcia"]);
});

describe("skupiny a členstvo", () => {
  it("zakladateľ je manažér", async () => {
    const { data } = await manazer.db.from("group_members").select("roles").eq("group_id", groupId).eq("user_id", manazer.id).single();
    expect(data?.roles).toEqual(["manazer"]);
  });

  it("cudzí človek skupinu ani členov nevidí", async () => {
    const g = await cudzi.db.from("groups").select("id").eq("id", groupId);
    expect(g.data).toEqual([]);
    const m = await cudzi.db.from("group_members").select("user_id").eq("group_id", groupId);
    expect(m.data).toEqual([]);
  });

  it("herec si nemôže pridať úlohu manažéra", async () => {
    await herec.db.from("group_members").update({ roles: ["herec", "manazer"] }).eq("group_id", groupId).eq("user_id", herec.id);
    const { data } = await admin.from("group_members").select("roles").eq("group_id", groupId).eq("user_id", herec.id).single();
    expect(data?.roles).toEqual(["herec"]);
  });

  it("herec nevidí predvolené honoráre (stĺpcové práva)", async () => {
    const { error } = await herec.db.from("group_members").select("default_fee_production_cents").eq("group_id", groupId);
    expect(error).not.toBeNull();
  });

  it("produkcia vidí cez member_fees len svoj honorár, manažér všetky", async () => {
    const p = await produkcia.db.rpc("member_fees", { p_group: groupId });
    expect(p.data?.map((r: { user_id: string }) => r.user_id)).toEqual([produkcia.id]);
    const m = await manazer.db.rpc("member_fees", { p_group: groupId });
    expect(m.data).toHaveLength(4);
  });

  it("posledného manažéra nemožno odobrať", async () => {
    const { error } = await manazer.db.from("group_members").delete().eq("group_id", groupId).eq("user_id", manazer.id);
    expect(error?.message).toMatch(/aspoň jeden manažér/);
  });

  it("úroveň prístupu: viac úloh → vyššia", async () => {
    const g = await manazer.db.rpc("create_group", { p_name: "Úrovne" });
    await addMember(g.data as string, produkcia.id, ["produkcia", "herec"]);
    const { data } = await produkcia.db.rpc("access_level", { p_group: g.data });
    expect(data).toBe(2);
  });
});

describe("pozvánky", () => {
  it("pozývať môže len manažér", async () => {
    const { error } = await herec.db.rpc("create_invitation", { p_group: groupId, p_email: "x@test.snura", p_roles: ["herec"] });
    expect(error?.message).toMatch(/len manažér/);
  });

  it("pozvánka pre iný e-mail sa nedá prijať", async () => {
    const t = await manazer.db.rpc("create_invitation", { p_group: groupId, p_email: "niekto@test.snura", p_roles: ["herec"] });
    const { error } = await cudzi.db.rpc("accept_invitation", { p_token: t.data });
    expect(error?.message).toMatch(/iný e-mail/);
  });

  it("platná pozvánka pridá člena s úlohami, druhýkrát už nefunguje", async () => {
    const novy = await makeUser("novy");
    const t = await manazer.db.rpc("create_invitation", { p_group: groupId, p_email: novy.email.toUpperCase(), p_roles: ["hudobnik", "host"] });
    expect(t.error).toBeNull();

    const pending = await novy.db.rpc("my_pending_invitations");
    expect(pending.data).toHaveLength(1);

    const ok = await novy.db.rpc("accept_invitation", { p_token: t.data });
    expect(ok.error).toBeNull();
    const { data } = await novy.db.from("group_members").select("roles").eq("group_id", groupId).eq("user_id", novy.id).single();
    expect(data?.roles).toEqual(["hudobnik", "host"]);

    const again = await novy.db.rpc("accept_invitation", { p_token: t.data });
    expect(again.error?.message).toMatch(/už bola použitá/);
  });

  it("vypršaná pozvánka neplatí (7 dní)", async () => {
    const neskoro = await makeUser("neskoro");
    const t = await manazer.db.rpc("create_invitation", { p_group: groupId, p_email: neskoro.email, p_roles: ["herec"] });
    await admin.from("invitations").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("email", neskoro.email);
    const { error } = await neskoro.db.rpc("accept_invitation", { p_token: t.data });
    expect(error?.message).toMatch(/vypršala/);
  });

  it("interná funkcia accept_invitation_row nie je dostupná klientovi", async () => {
    const { error } = await cudzi.db.rpc("accept_invitation_row", { p_inv: { id: crypto.randomUUID(), group_id: groupId, email: cudzi.email, roles: ["manazer"], status: "caka", expires_at: "2100-01-01" } });
    expect(error).not.toBeNull();
    expect(await cudzi.db.rpc("is_member", { p_group: groupId }).then((r) => r.data)).toBe(false);
  });

  it("herec nevidí zoznam pozvánok", async () => {
    const { data } = await herec.db.from("invitations").select("id").eq("group_id", groupId);
    expect(data).toEqual([]);
  });
});

describe("podujatia a schvaľovanie", () => {
  async function propose(participants: string[]) {
    const { data, error } = await manazer.db.rpc("propose_event", {
      p_group: groupId,
      p_title: "Stand-up Trnava",
      p_starts_at: "2027-01-15T18:00:00Z",
      p_ends_at: "2027-01-15T20:00:00Z",
      p_participants: participants,
      p_city: "Trnava",
    });
    if (error) throw error;
    return data as string;
  }
  const status = async (id: string) => (await admin.from("events").select("status").eq("id", id).single()).data?.status;

  it("herec nemôže navrhnúť podujatie", async () => {
    const { error } = await herec.db.rpc("propose_event", {
      p_group: groupId, p_title: "X", p_starts_at: "2027-01-01T18:00:00Z", p_ends_at: null, p_participants: [herec.id],
    });
    expect(error?.message).toMatch(/len manažér/);
  });

  it("účastník musí byť členom skupiny", async () => {
    await expect(propose([manazer.id, cudzi.id])).rejects.toMatchObject({ message: expect.stringMatching(/nie je členom/) });
  });

  it("všetci potvrdia → potvrdene; manažér môže potvrdiť za člena", async () => {
    const id = await propose([manazer.id, herec.id, herec2.id]);
    expect(await status(id)).toBe("navrh");

    await manazer.db.from("event_participants").update({ status: "potvrdil" }).eq("event_id", id).eq("user_id", manazer.id);
    await herec.db.from("event_participants").update({ status: "potvrdil" }).eq("event_id", id).eq("user_id", herec.id);
    expect(await status(id)).toBe("navrh");

    // herec nemôže potvrdiť za iného
    await herec.db.from("event_participants").update({ status: "potvrdil" }).eq("event_id", id).eq("user_id", herec2.id);
    expect(await status(id)).toBe("navrh");

    // manažér za herca2
    const { error } = await manazer.db.from("event_participants").update({ status: "potvrdil" }).eq("event_id", id).eq("user_id", herec2.id);
    expect(error).toBeNull();
    expect(await status(id)).toBe("potvrdene");

    const { data } = await admin.from("event_participants").select("confirmed_by").eq("event_id", id).eq("user_id", herec2.id).single();
    expect(data?.confirmed_by).toBe(manazer.id);

    // odmietnutie vráti stav na návrh
    await herec.db.from("event_participants").update({ status: "odmietol" }).eq("event_id", id).eq("user_id", herec.id);
    expect(await status(id)).toBe("navrh");
  });

  it("člen nemôže meniť iné stĺpce účasti ani podujatie", async () => {
    const id = await propose([manazer.id, herec.id]);
    const p = await herec.db.from("event_participants").update({ confirmed_by: manazer.id }).eq("event_id", id).eq("user_id", herec.id);
    expect(p.error).not.toBeNull();
    await herec.db.from("events").update({ title: "Hacknuté" }).eq("id", id);
    expect((await admin.from("events").select("title").eq("id", id).single()).data?.title).toBe("Stand-up Trnava");
  });

  it("na zrušené podujatie sa nedá odpovedať", async () => {
    const id = await propose([manazer.id, herec.id]);
    await manazer.db.from("events").update({ status: "zrusene" }).eq("id", id);
    const { error } = await herec.db.from("event_participants").update({ status: "potvrdil" }).eq("event_id", id).eq("user_id", herec.id);
    expect(error?.message).toMatch(/nemožno odpovedať/);
  });

  it("cudzí podujatia nevidí, produkcia áno", async () => {
    const id = await propose([manazer.id, produkcia.id]);
    expect((await cudzi.db.from("events").select("id").eq("id", id)).data).toEqual([]);
    expect((await produkcia.db.from("events").select("id").eq("id", id)).data).toHaveLength(1);
  });
});

describe("aktivity a obsadenosť", () => {
  beforeAll(async () => {
    const { error } = await herec.db.from("activities").insert({
      title: "Rádio Expres – tajné", starts_at: "2027-01-10T09:00:00Z", ends_at: "2027-01-10T12:00:00Z",
    });
    if (error) throw error;
  });

  it("aktivitu vidí len vlastník", async () => {
    expect((await herec.db.from("activities").select("title")).data).toHaveLength(1);
    expect((await manazer.db.from("activities").select("title").eq("user_id", herec.id)).data).toEqual([]);
    expect((await herec2.db.from("activities").select("title").eq("user_id", herec.id)).data).toEqual([]);
  });

  it("manažér vidí obsadenosť len ako čas, bez názvu", async () => {
    const { data, error } = await manazer.db.rpc("group_busy", {
      p_group: groupId, p_from: "2027-01-10T00:00:00Z", p_to: "2027-01-11T00:00:00Z",
    });
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(Object.keys(data![0]).sort()).toEqual(["ends_at", "starts_at", "user_id"]);
    expect(JSON.stringify(data)).not.toMatch(/Rádio/);
  });

  it("herec ani produkcia obsadenosť ostatných nevidia", async () => {
    const args = { p_group: groupId, p_from: "2027-01-10T00:00:00Z", p_to: "2027-01-11T00:00:00Z" };
    expect((await herec.db.rpc("group_busy", args)).error?.message).toMatch(/len manažér/);
    expect((await produkcia.db.rpc("group_busy", args)).error?.message).toMatch(/len manažér/);
  });
});

describe("osobné údaje (GDPR)", () => {
  beforeAll(async () => {
    const { error } = await herec.db.from("profiles_private").update({ iban: "SK3112000000198742637541", address: "Hlavná 1" }).eq("user_id", herec.id);
    if (error) throw error;
  });

  it("vlastník vidí svoje údaje", async () => {
    const { data } = await herec.db.from("profiles_private").select("iban").eq("user_id", herec.id).single();
    expect(data?.iban).toBe("SK3112000000198742637541");
  });

  it("herec nevidí osobné údaje iného herca", async () => {
    expect((await herec2.db.from("profiles_private").select("iban").eq("user_id", herec.id)).data).toEqual([]);
    expect((await herec2.db.rpc("get_member_private", { p_user: herec.id })).error?.message).toMatch(/oprávnenie/);
  });

  it("manažér ich vidí cez funkciu a čítanie sa zapíše do auditu (bez hodnôt)", async () => {
    const { data } = await manazer.db.rpc("get_member_private", { p_user: herec.id, p_group: groupId });
    expect(data?.[0]?.iban).toBe("SK3112000000198742637541");
    const log = await admin.from("audit_log").select("*").eq("actor_id", manazer.id).eq("record_id", herec.id).eq("action", "read");
    expect(log.data?.length).toBeGreaterThan(0);
    expect(JSON.stringify(log.data)).not.toMatch(/SK31|Hlavná/);
  });

  it("zmena osobných údajov sa auditne zapíše", async () => {
    const log = await admin.from("audit_log").select("action").eq("actor_id", herec.id).eq("table_name", "profiles_private");
    expect(log.data?.map((r) => r.action)).toContain("update");
  });

  it("cudzí nevidí ani verejný profil", async () => {
    expect((await cudzi.db.from("profiles").select("id").eq("id", herec.id)).data).toEqual([]);
  });

  it("bežný používateľ nečíta audit_log", async () => {
    expect((await manazer.db.from("audit_log").select("id")).data).toEqual([]);
  });
});
