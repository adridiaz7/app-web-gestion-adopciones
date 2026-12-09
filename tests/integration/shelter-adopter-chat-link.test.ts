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

const profile = async (as = shelter.id) =>
  request(createApp())
    .get(`/api/shelter/adopters/${String(adopter.id)}`)
    .set("Cookie", await sessionCookie(as));

/** The adopter asks this shelter for a visit through the API, which opens the pair's conversation (RN-134). */
async function requestVisit(shelterId = shelter.id): Promise<void> {
  const pet = await createPet({ shelterId, name: "Luna" });
  const slot = await createVisitSlot({
    shelterId,
    startsAt: new Date(Date.now() + 7 * DAY),
  });
  const res = await request(createApp())
    .post("/api/adopter/visits")
    .set("Cookie", await sessionCookie(adopter.id))
    .send({ petId: pet.id, slotId: slot.id });
  expect(res.status).toBe(201);
}

beforeEach(async () => {
  await truncateAll();
  shelter = await createShelter();
  adopter = await createAdopter();
});

describe("CU-22, CU-33: from the adopter's profile straight to their chat (owner's decision of 08/12/2026)", () => {
  it("RN-134: the profile carries the conversation between this shelter and the adopter", async () => {
    await requestVisit();
    const { rows } = await getPool().query<{ id: string }>(
      `SELECT id FROM "Conversation" WHERE adopter_id = $1 AND shelter_id = $2`,
      [adopter.id, shelter.id],
    );

    const res = await profile();

    expect(res.status).toBe(200);
    expect(res.body.conversationId).toBe(Number(rows[0]?.id));
  });

  it("RN-29: the shelter's own conversation, never the adopter's chat with another shelter", async () => {
    const other = await createShelter();
    await requestVisit(other.id);
    await requestVisit();
    const { rows } = await getPool().query<{ id: string; shelter_id: string }>(
      `SELECT id, shelter_id FROM "Conversation" WHERE adopter_id = $1`,
      [adopter.id],
    );
    const mine = rows.find((row) => Number(row.shelter_id) === shelter.id);

    const res = await profile();

    expect(rows).toHaveLength(2);
    expect(res.body.conversationId).toBe(Number(mine?.id));
  });
});
