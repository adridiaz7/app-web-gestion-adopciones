import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getPool } from "../../src/server/db/pool.js";
import { sessionCookie } from "../helpers/auth.js";
import { truncateAll } from "../helpers/db.js";
import { createAdopter, createPet, createShelter, createVisitSlot, type CreatedUser } from "../helpers/factories.js";

const DAY = 24 * 60 * 60 * 1000;

let shelter: CreatedUser;
let adopter: CreatedUser;

const read = async (conversationId: number, userId: number) =>
  request(createApp())
    .get(`/api/conversations/${String(conversationId)}/messages`)
    .set("Cookie", await sessionCookie(userId));

/** Opens the pair's conversation the way the app does: the adopter requests a visit (RN-134). */
async function openConversation(): Promise<number> {
  const pet = await createPet({ shelterId: shelter.id, name: "Luna" });
  const slot = await createVisitSlot({ shelterId: shelter.id, startsAt: new Date(Date.now() + 7 * DAY), capacity: 5 });
  const res = await request(createApp())
    .post("/api/adopter/visits")
    .set("Cookie", await sessionCookie(adopter.id))
    .send({ petId: pet.id, slotId: slot.id });
  expect(res.status).toBe(201);
  const { rows } = await getPool().query<{ id: number }>(`SELECT id FROM "Conversation" WHERE adopter_id = $1 AND shelter_id = $2`, [adopter.id, shelter.id]);
  return rows[0]?.id ?? 0;
}

beforeEach(async () => {
  await truncateAll();
  shelter = await createShelter({ name: "Refugio Esperanza" });
  adopter = await createAdopter();
});

describe("CU-33, CU-22: from the chat, the shelter reaches the adopter's profile", () => {
  it("RN-29, RN-134: the shelter's conversation header carries the adopter's id, to link to their profile", async () => {
    const id = await openConversation();

    const res = await read(id, shelter.id);

    expect(res.status).toBe(200);
    expect(res.body.conversation.adopterId).toBe(adopter.id);
    const profile = await request(createApp())
      .get(`/api/shelter/adopters/${String(adopter.id)}`)
      .set("Cookie", await sessionCookie(shelter.id));
    expect(profile.status).toBe(200);
  });

  it("CU-33: the adopter's header has no adopter id (they are not shown a link to themselves)", async () => {
    const id = await openConversation();

    const res = await read(id, adopter.id);

    expect(res.status).toBe(200);
    expect(res.body.conversation).not.toHaveProperty("adopterId");
  });

  it("RN-13: no link once the adopter has deleted their account", async () => {
    const id = await openConversation();
    await getPool().query(`UPDATE "App_user" SET deleted_at = now() WHERE id = $1`, [adopter.id]);

    const res = await read(id, shelter.id);

    expect(res.status).toBe(200);
    expect(res.body.conversation).not.toHaveProperty("adopterId");
  });
});
