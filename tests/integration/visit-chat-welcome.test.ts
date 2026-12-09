import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getPool } from "../../src/server/db/pool.js";
import { sessionCookie } from "../helpers/auth.js";
import { truncateAll } from "../helpers/db.js";
import {
  createAdmin,
  createAdopter,
  createPet,
  createShelter,
  createVisitSlot,
  type CreatedUser,
} from "../helpers/factories.js";

const DAY = 24 * 60 * 60 * 1000;

let shelter: CreatedUser;
let adopter: CreatedUser;

async function requestVisit(
  petName: string,
  inDays: number,
): Promise<request.Response> {
  const pet = await createPet({ shelterId: shelter.id, name: petName });
  const slot = await createVisitSlot({
    shelterId: shelter.id,
    startsAt: new Date(Date.now() + inDays * DAY),
    capacity: 5,
  });
  return request(createApp())
    .post("/api/adopter/visits")
    .set("Cookie", await sessionCookie(adopter.id))
    .send({ petId: pet.id, slotId: slot.id });
}

const context = async (conversationId: number, userId: number) =>
  request(createApp())
    .get(`/api/conversations/${String(conversationId)}/context`)
    .set("Cookie", await sessionCookie(userId));

async function pairConversation(): Promise<number> {
  const { rows } = await getPool().query<{ id: number }>(
    `SELECT id FROM "Conversation" WHERE adopter_id = $1 AND shelter_id = $2`,
    [adopter.id, shelter.id],
  );
  return Number(rows[0]?.id);
}

beforeEach(async () => {
  await truncateAll();
  shelter = await createShelter({ name: "Refugio Esperanza" });
  adopter = await createAdopter();
});

describe("CU-23, CU-33: from the visit request straight to the shelter's chat", () => {
  it("RN-133, RN-134: a visit request returns the pair's conversation, the same one on every request", async () => {
    const first = await requestVisit("Luna", 7);
    const second = await requestVisit("Pistacho", 8);

    expect(first.status).toBe(201);
    expect(first.body.conversationId).toBe(await pairConversation());
    expect(second.body.conversationId).toBe(first.body.conversationId);
  });

  it("CU-33: the conversation's context carries the latest visit the adopter requested, for the welcome of an empty chat", async () => {
    await requestVisit("Luna", 9);
    const latest = await requestVisit("Pistacho", 7);

    const res = await context(latest.body.conversationId as number, adopter.id);

    expect(res.status).toBe(200);
    expect(res.body.latestVisit).toEqual({
      petName: "Pistacho",
      startsAt: latest.body.visit.startsAt,
      endsAt: latest.body.visit.endsAt,
    });
  });

  it("CU-33: the shelter reads the same context; nobody else does", async () => {
    const { body } = await requestVisit("Luna", 7);
    const id = body.conversationId as number;

    expect((await context(id, shelter.id)).body.latestVisit).toMatchObject({
      petName: "Luna",
    });
    expect((await context(id, (await createAdopter()).id)).status).toBe(404);
    expect((await context(id, (await createShelter()).id)).status).toBe(404);
  });

  it("CU-33: the context needs a session (401) and is not for an administrator (403)", async () => {
    const { body } = await requestVisit("Luna", 7);
    const id = body.conversationId as number;

    expect(
      (
        await request(createApp()).get(
          `/api/conversations/${String(id)}/context`,
        )
      ).status,
    ).toBe(401);
    expect((await context(id, (await createAdmin()).id)).status).toBe(403);
  });
});
