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
  createVisit,
  createVisitSlot,
  type CreatedUser,
} from "../helpers/factories.js";

const DAY = 24 * 60 * 60 * 1000;

let shelter: CreatedUser;
let adopter: CreatedUser;

const profile = async (adopterId = adopter.id, as = shelter.id) =>
  request(createApp())
    .get(`/api/shelter/adopters/${String(adopterId)}`)
    .set("Cookie", await sessionCookie(as));

/** An adoption request of the adopter for a new pet of `shelterId`, after a completed visit (RN-114). */
async function adoption(
  petName: string,
  status = "PENDING",
  shelterId = shelter.id,
  daysAgo = 1,
): Promise<{ petId: number; createdAt: string }> {
  const pet = await createPet({ shelterId, name: petName });
  const slot = await createVisitSlot({
    shelterId,
    startsAt: new Date(Date.now() - 10 * DAY),
  });
  const { id: visitId } = await createVisit({
    adopterId: adopter.id,
    shelterId,
    petId: pet.id,
    slotId: slot.id,
    status: "CONFIRMED",
  });
  await getPool().query(
    `UPDATE "Visit" SET status = 'COMPLETED', attendance_marked_by = 'SHELTER', attendance_marked_at = now() WHERE id = $1`,
    [visitId],
  );
  const { rows } = await getPool().query<{ created_at: Date }>(
    `INSERT INTO "Adoption" (adopter_id, pet_id, visit_id, questionnaire_answers, status, decided_at, rejection_reason, created_at)
     VALUES ($1, $2, $3, '{}', $4, CASE WHEN $4 = 'PENDING' THEN NULL ELSE now() END, CASE WHEN $4 = 'REJECTED' THEN 'No encaja' END, now() - $5 * interval '1 day')
     RETURNING created_at`,
    [adopter.id, pet.id, visitId, status, daysAgo],
  );
  return {
    petId: pet.id,
    createdAt: (rows[0]?.created_at ?? new Date()).toISOString(),
  };
}

beforeEach(async () => {
  await truncateAll();
  shelter = await createShelter();
  adopter = await createAdopter();
});

describe("CU-22, CU-28: the adopter's profile tells the shelter they asked to adopt (owner's decision of 08/12/2026)", () => {
  it("CU-28: lists the adopter's pending adoption requests to this shelter, oldest first", async () => {
    const newer = await adoption("Pistacho", "PENDING", shelter.id, 1);
    const older = await adoption("Luna", "PENDING", shelter.id, 3);

    const res = await profile();

    expect(res.status).toBe(200);
    expect(res.body.pendingAdoptions).toEqual([
      { petId: older.petId, petName: "Luna", requestedAt: older.createdAt },
      { petId: newer.petId, petName: "Pistacho", requestedAt: newer.createdAt },
    ]);
  });

  it("CU-28: requests already decided are not pending", async () => {
    await adoption("Toby", "REJECTED");

    expect((await profile()).body.pendingAdoptions).toEqual([]);
  });

  it("RN-29: never the adopter's requests to other shelters", async () => {
    const other = await createShelter();
    await adoption("Kira", "PENDING", other.id);
    await createVisit({
      adopterId: adopter.id,
      shelterId: shelter.id,
      petId: (await createPet({ shelterId: shelter.id, name: "Luna" })).id,
      slotId: (
        await createVisitSlot({
          shelterId: shelter.id,
          startsAt: new Date(Date.now() + 5 * DAY),
        })
      ).id,
      status: "PENDING",
    });

    expect((await profile()).body.pendingAdoptions).toEqual([]);
  });
});
