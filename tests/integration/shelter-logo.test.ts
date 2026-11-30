import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getPool } from "../../src/server/db/pool.js";
import { sessionCookie } from "../helpers/auth.js";
import { truncateAll } from "../helpers/db.js";
import { createAdopter, createPet, createShelter, createVisit, createVisitSlot, type CreatedUser } from "../helpers/factories.js";

const DAY = 24 * 60 * 60 * 1000;
const LOGO = "/uploads/logo-huellas.png";

let withLogo: CreatedUser;
let withoutLogo: CreatedUser;
let adopter: CreatedUser;
let cookie: string;

const get = (path: string, as = cookie) => request(createApp()).get(path).set("Cookie", as);
const requestVisit = (petId: number, slotId: number) => request(createApp()).post("/api/adopter/visits").set("Cookie", cookie).send({ petId, slotId });

/** The logo (by shelter name) of every item of a list with `shelterName` and `shelterLogoUrl`. */
const logos = (items: { shelterName: string; shelterLogoUrl: string | null }[]) =>
  Object.fromEntries(items.map((i) => [i.shelterName, i.shelterLogoUrl]));

/** A visit of the adopter to a new pet of the shelter, `days` from now. */
async function visit(shelterId: number, days: number): Promise<number> {
  const pet = await createPet({ shelterId });
  const slot = await createVisitSlot({ shelterId, startsAt: new Date(Date.now() + days * DAY) });
  return (await createVisit({ adopterId: adopter.id, shelterId, petId: pet.id, slotId: slot.id, status: "PENDING" })).id;
}

/** An approved adoption by the adopter of a new pet of the shelter. */
async function adoption(shelterId: number): Promise<void> {
  const pet = await createPet({ shelterId });
  const slot = await createVisitSlot({ shelterId, startsAt: new Date(Date.now() - 3 * DAY) });
  const v = await createVisit({ adopterId: adopter.id, shelterId, petId: pet.id, slotId: slot.id, status: "CONFIRMED" });
  await getPool().query(`UPDATE "Visit" SET status = 'COMPLETED', attendance_marked_by = 'SYSTEM', attendance_marked_at = now() WHERE id = $1`, [v.id]);
  await getPool().query(
    `INSERT INTO "Adoption" (adopter_id, pet_id, visit_id, questionnaire_answers, status, decided_at) VALUES ($1, $2, $3, '{}', 'APPROVED', now())`,
    [adopter.id, pet.id, v.id],
  );
}

/** Opens the conversation of the pair the way the app does (RN-134) and returns its id. */
async function openConversation(shelterId: number): Promise<number> {
  const pet = await createPet({ shelterId });
  const slot = await createVisitSlot({ shelterId, startsAt: new Date(Date.now() + 7 * DAY) });
  expect((await requestVisit(pet.id, slot.id)).status).toBe(201);
  const { rows } = await getPool().query<{ id: number }>(`SELECT id FROM "Conversation" WHERE adopter_id = $1 AND shelter_id = $2`, [adopter.id, shelterId]);
  return rows[0]?.id ?? 0;
}

beforeEach(async () => {
  await truncateAll();
  withLogo = await createShelter({ name: "Huellas" });
  withoutLogo = await createShelter({ name: "Bigotes" });
  await getPool().query(`UPDATE "Shelter" SET logo_path = $2 WHERE user_id = $1`, [withLogo.id, LOGO]);
  adopter = await createAdopter();
  cookie = await sessionCookie(adopter.id);
});

describe("T-62 the shelter's logo next to its name", () => {
  it("T-62, CU-09: each gallery card carries the shelter's logo, or null", async () => {
    await createPet({ shelterId: withLogo.id });
    await createPet({ shelterId: withoutLogo.id });

    const res = await get("/api/pets");

    expect(res.status).toBe(200);
    expect(logos(res.body.pets)).toEqual({ Huellas: LOGO, Bigotes: null });
  });

  it("T-62, CU-10: the pet to rate in discover carries the shelter's logo", async () => {
    await createPet({ shelterId: withLogo.id });

    const res = await get("/api/adopter/discover");

    expect(res.body.pet).toEqual(expect.objectContaining({ shelterName: "Huellas", shelterLogoUrl: LOGO }));
  });

  it("T-62, CU-12: the favourites carry the shelter's logo, or null", async () => {
    for (const shelter of [withLogo, withoutLogo]) {
      const pet = await createPet({ shelterId: shelter.id });
      expect((await request(createApp()).put(`/api/adopter/favorites/${String(pet.id)}`).set("Cookie", cookie)).status).toBe(200);
    }

    const res = await get("/api/adopter/favorites");

    expect(logos(res.body.favorites)).toEqual({ Huellas: LOGO, Bigotes: null });
  });

  it("T-62, CU-11: the pet profile carries the shelter's logo, or null", async () => {
    const shown = await createPet({ shelterId: withLogo.id });
    const plain = await createPet({ shelterId: withoutLogo.id });

    expect((await get(`/api/pets/${String(shown.id)}`)).body.pet.shelter).toEqual(expect.objectContaining({ name: "Huellas", logoUrl: LOGO }));
    expect((await get(`/api/pets/${String(plain.id)}`)).body.pet.shelter).toEqual(expect.objectContaining({ name: "Bigotes", logoUrl: null }));
  });

  it("T-62, CU-23: the visit just requested carries the shelter's logo, or null", async () => {
    for (const [shelter, logo] of [[withLogo, LOGO], [withoutLogo, null]] as const) {
      const pet = await createPet({ shelterId: shelter.id });
      const slot = await createVisitSlot({ shelterId: shelter.id, startsAt: new Date(Date.now() + 7 * DAY) });
      const res = await requestVisit(pet.id, slot.id);
      expect(res.status).toBe(201);
      expect(res.body.visit.shelterLogoUrl).toBe(logo);
    }
  });

  it("T-62, CU-21: the adopter's visits and quotas carry the shelter's logo, or null", async () => {
    await visit(withLogo.id, 4);
    await visit(withoutLogo.id, 5);

    const res = await get("/api/adopter/visits");

    expect(res.status).toBe(200);
    expect(logos(res.body.visits)).toEqual({ Huellas: LOGO, Bigotes: null });
    expect(logos(res.body.quotas)).toEqual({ Huellas: LOGO, Bigotes: null });
  });

  it("T-62, CU-21: the adopter's adoptions carry the shelter's logo, or null", async () => {
    await adoption(withLogo.id);
    await adoption(withoutLogo.id);

    const res = await get("/api/adopter/adoptions");

    expect(res.status).toBe(200);
    expect(logos(res.body.adoptions)).toEqual({ Huellas: LOGO, Bigotes: null });
  });

  it("T-62, CU-33: the conversations carry the logo of their shelter, for the adopter and for the shelter", async () => {
    const shown = await openConversation(withLogo.id);
    const plain = await openConversation(withoutLogo.id);

    const forAdopter = await get("/api/conversations");
    const byId = (list: { id: number; shelterLogoUrl: string | null }[]) => Object.fromEntries(list.map((c) => [c.id, c.shelterLogoUrl]));
    expect(byId(forAdopter.body.conversations)).toEqual({ [shown]: LOGO, [plain]: null });

    const forShelter = await get("/api/conversations", await sessionCookie(withLogo.id));
    expect(byId(forShelter.body.conversations)).toEqual({ [shown]: LOGO });
  });

  it("T-62, CU-33: the header of a conversation carries the logo of its shelter, or null", async () => {
    const shown = await openConversation(withLogo.id);
    const plain = await openConversation(withoutLogo.id);

    expect((await get(`/api/conversations/${String(shown)}/messages`)).body.conversation.shelterLogoUrl).toBe(LOGO);
    expect((await get(`/api/conversations/${String(shown)}/messages`, await sessionCookie(withLogo.id))).body.conversation.shelterLogoUrl).toBe(LOGO);
    expect((await get(`/api/conversations/${String(plain)}/messages`)).body.conversation.shelterLogoUrl).toBeNull();
  });
});
