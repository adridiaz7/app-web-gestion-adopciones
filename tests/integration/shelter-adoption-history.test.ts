import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getPool } from "../../src/server/db/pool.js";
import { sessionCookie } from "../helpers/auth.js";
import { truncateAll } from "../helpers/db.js";
import { createAdopter, createPet, createShelter, createVisit, createVisitSlot, type CreatedUser } from "../helpers/factories.js";

const DAY = 24 * 60 * 60 * 1000;

let shelter: CreatedUser;
let adopter: CreatedUser;

const get = async (userId: number) => request(createApp()).get("/api/shelter/adoptions/history").set("Cookie", await sessionCookie(userId));

interface Options {
  status: "APPROVED" | "COMPLETED" | "RETURNED" | "CANCELLED";
  petName: string;
  shelterId?: number;
  deliveredDaysAgo?: number;
  withPhoto?: boolean;
}

/** An adoption of a new pet of the shelter, with its earlier completed visit (RN-114). */
async function adoption({ status, petName, shelterId = shelter.id, deliveredDaysAgo = 10, withPhoto = false }: Options): Promise<number> {
  const pet = await createPet({ shelterId, name: petName });
  if (withPhoto) await getPool().query(`INSERT INTO "Pet_photo" (pet_id, path, position) VALUES ($1, '/uploads/main.jpg', 1), ($1, '/uploads/second.jpg', 2)`, [pet.id]);
  const slot = await createVisitSlot({ shelterId, startsAt: new Date(Date.now() - 40 * DAY) });
  const visit = await createVisit({ adopterId: adopter.id, shelterId, petId: pet.id, slotId: slot.id, status: "CONFIRMED" });
  await getPool().query(`UPDATE "Visit" SET status = 'COMPLETED', attendance_marked_by = 'SYSTEM', attendance_marked_at = now() WHERE id = $1`, [visit.id]);
  const delivered = status === "COMPLETED" || status === "RETURNED" ? new Date(Date.now() - deliveredDaysAgo * DAY) : null;
  const returned = status === "RETURNED" ? new Date(Date.now() - 2 * DAY) : null;
  const { rows } = await getPool().query<{ id: number }>(
    `INSERT INTO "Adoption" (adopter_id, pet_id, visit_id, questionnaire_answers, status, decided_at, delivered_at, returned_at, return_reason, cancelled_by, cancelled_at)
     VALUES ($1, $2, $3, '{}', $4, now(), $5, $6, $7, CASE WHEN $4 = 'CANCELLED' THEN 'ADOPTER' END, CASE WHEN $4 = 'CANCELLED' THEN now() END) RETURNING id`,
    [adopter.id, pet.id, visit.id, status, delivered, returned, returned ? "No se adaptó a los niños." : null],
  );
  return rows[0]?.id ?? 0;
}

beforeEach(async () => {
  await truncateAll();
  shelter = await createShelter({ name: "Huellas" });
  adopter = await createAdopter({ firstName: "Ane", lastName: "Etxeberria" });
});

describe("T-64 CU-22, CU-32 GET /api/shelter/adoptions/history", () => {
  it("CU-22, CU-32: lists completed and returned adoptions with pet, adopter and dates, latest delivery first", async () => {
    const older = await adoption({ status: "RETURNED", petName: "Toby", deliveredDaysAgo: 400 });
    const newer = await adoption({ status: "COMPLETED", petName: "Kira", deliveredDaysAgo: 5, withPhoto: true });

    const res = await get(shelter.id);

    expect(res.status).toBe(200);
    expect(res.body.adoptions).toEqual([
      {
        id: newer,
        status: "COMPLETED",
        petId: expect.any(Number),
        petName: "Kira",
        photoUrl: "/uploads/main.jpg",
        adopterId: adopter.id,
        adopterName: "Ane Etxeberria",
        deliveredAt: expect.any(String),
        returnedAt: null,
        returnReason: null,
      },
      {
        id: older,
        status: "RETURNED",
        petId: expect.any(Number),
        petName: "Toby",
        photoUrl: null,
        adopterId: adopter.id,
        adopterName: "Ane Etxeberria",
        deliveredAt: expect.any(String),
        returnedAt: expect.any(String),
        returnReason: "No se adaptó a los niños.",
      },
    ]);
  });

  it("RN-131: a returned adoption carries the reason of the return", async () => {
    await adoption({ status: "RETURNED", petName: "Toby" });

    const res = await get(shelter.id);

    expect(res.body.adoptions[0]).toMatchObject({ status: "RETURNED", returnReason: "No se adaptó a los niños." });
  });

  it("CU-22: leaves out other states and the adoptions of other shelters", async () => {
    await adoption({ status: "APPROVED", petName: "Luna" });
    await adoption({ status: "CANCELLED", petName: "Nala" });
    await adoption({ status: "COMPLETED", petName: "Ajena", shelterId: (await createShelter()).id });

    const res = await get(shelter.id);

    expect(res.status).toBe(200);
    expect(res.body.adoptions).toEqual([]);
  });

  it("CU-22: needs a session and the shelter role", async () => {
    expect((await request(createApp()).get("/api/shelter/adoptions/history")).status).toBe(401);
    expect((await get(adopter.id)).status).toBe(403);
  });
});
