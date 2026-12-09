import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getPool } from "../../src/server/db/pool.js";
import { sessionCookie } from "../helpers/auth.js";
import { truncateAll } from "../helpers/db.js";
import {
  createAdopter,
  createPet,
  createShelter,
  createVisitSlot,
  type CreatedUser,
} from "../helpers/factories.js";

const DAY = 24 * 60 * 60 * 1000;

let shelter: CreatedUser;
let adopter: CreatedUser;

/** The adopter asks for a visit to a new pet of the shelter; returns the pet and the pair's conversation. */
async function requestVisit(
  petName: string,
  days: number,
): Promise<{ petId: number; conversationId: number }> {
  const pet = await createPet({ shelterId: shelter.id, name: petName });
  const slot = await createVisitSlot({
    shelterId: shelter.id,
    startsAt: new Date(Date.now() + days * DAY),
  });
  const res = await request(createApp())
    .post("/api/adopter/visits")
    .set("Cookie", await sessionCookie(adopter.id))
    .send({ petId: pet.id, slotId: slot.id });
  expect(res.status).toBe(201);
  return { petId: pet.id, conversationId: res.body.conversationId as number };
}

const context = async (conversationId: number, userId: number) =>
  request(createApp())
    .get(`/api/conversations/${String(conversationId)}/context`)
    .set("Cookie", await sessionCookie(userId));

beforeEach(async () => {
  await truncateAll();
  shelter = await createShelter();
  adopter = await createAdopter();
});

describe("CU-33: the chat's context strip shows the pet of the latest visit (owner's decision of 09/12/2026)", () => {
  it("CU-33: carries the id and main photo of the latest visit's pet, for both parties", async () => {
    await requestVisit("Luna", 7);
    const { petId, conversationId } = await requestVisit("Paprika", 8);
    await getPool().query(
      `INSERT INTO "Pet_photo" (pet_id, path, position) VALUES ($1, '/uploads/pets/second.jpg', 2), ($1, '/uploads/pets/main.jpg', 1)`,
      [petId],
    );

    const asAdopter = await context(conversationId, adopter.id);
    const asShelter = await context(conversationId, shelter.id);

    expect(asAdopter.body.latestPet).toEqual({ id: petId, photoUrl: "/uploads/pets/main.jpg", visible: true });
    expect(asShelter.body.latestPet).toEqual(asAdopter.body.latestPet);
  });

  it("CU-33: a pet with no photo still carries its id, with no photo", async () => {
    const { petId, conversationId } = await requestVisit("Toby", 7);

    expect((await context(conversationId, adopter.id)).body.latestPet).toEqual({ id: petId, photoUrl: null, visible: true });
  });
  it("CU-33, RN-58: once the pet is no longer listed, the adopter cannot open its public page", async () => {
    const { petId, conversationId } = await requestVisit("Luna", 7);
    await getPool().query(`UPDATE "Pet" SET status = 'RESERVED' WHERE id = $1`, [petId]);

    expect((await context(conversationId, adopter.id)).body.latestPet).toMatchObject({ id: petId, visible: false });
  });

  it("RN-77: nor while the shelter blocks the adopter; the shelter can always open its own pet", async () => {
    const { petId, conversationId } = await requestVisit("Luna", 7);
    await getPool().query(`INSERT INTO "Block" (shelter_id, adopter_id, reason) VALUES ($1, $2, 'OTHER')`, [shelter.id, adopter.id]);

    expect((await context(conversationId, adopter.id)).body.latestPet).toMatchObject({ id: petId, visible: false });
    expect((await context(conversationId, shelter.id)).body.latestPet).toMatchObject({ id: petId, visible: true });
  });
});

