import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getPool } from "../../src/server/db/pool.js";
import { sessionCookie } from "../helpers/auth.js";
import { truncateAll } from "../helpers/db.js";
import { createAdmin, createAdopter, createPet, createShelter, createVisit, createVisitSlot, type CreatedUser } from "../helpers/factories.js";

let shelter: CreatedUser;
let adopter: CreatedUser;
let cookie: string;

const STARTS_AT = new Date("2026-11-20T10:00:00.000Z");

async function incident(reporterId: number, reportedId: number, link: { visitId?: number; adoptionId?: number } = {}): Promise<number> {
  const { rows } = await getPool().query<{ id: number }>(
    `INSERT INTO "Incident" (reporter_id, reported_id, reason, description, visit_id, adoption_id)
     VALUES ($1, $2, 'OTHER', 'Algo pasó', $3, $4) RETURNING id`,
    [reporterId, reportedId, link.visitId ?? null, link.adoptionId ?? null],
  );
  return rows[0]?.id ?? 0;
}

async function listed(): Promise<Record<string, unknown>[]> {
  const res = await request(createApp()).get("/api/admin/incidents").set("Cookie", cookie);
  expect(res.status).toBe(200);
  return res.body.incidents as Record<string, unknown>[];
}

async function visitToDiana(): Promise<{ petId: number; visitId: number }> {
  const pet = await createPet({ shelterId: shelter.id, name: "Diana" });
  const slot = await createVisitSlot({ shelterId: shelter.id, startsAt: STARTS_AT });
  const visit = await createVisit({ adopterId: adopter.id, shelterId: shelter.id, petId: pet.id, slotId: slot.id, status: "CONFIRMED" });
  return { petId: pet.id, visitId: visit.id };
}

beforeEach(async () => {
  await truncateAll();
  cookie = await sessionCookie((await createAdmin()).id);
  shelter = await createShelter({ name: "Can Solo" });
  adopter = await createAdopter({ firstName: "Ane", lastName: "Etxeberria" });
});

describe("T-59 CU-37 incidents with context", () => {
  it("RN-165: each incident carries the name and the role of both parties", async () => {
    await incident(adopter.id, shelter.id);
    await incident(shelter.id, adopter.id);

    const incidents = await listed();

    expect(incidents.map((i) => [i.reporterName, i.reporterRole, i.reportedName, i.reportedRole])).toEqual([
      ["Ane Etxeberria", "ADOPTER", "Can Solo", "SHELTER"],
      ["Can Solo", "SHELTER", "Ane Etxeberria", "ADOPTER"],
    ]);
  });

  it("RN-166: an incident about a visit carries the pet, the date of the slot and the visit's status", async () => {
    const { visitId } = await visitToDiana();
    await incident(adopter.id, shelter.id, { visitId });

    const [found] = await listed();

    expect(found?.context).toEqual({ kind: "VISIT", petName: "Diana", date: STARTS_AT.toISOString(), status: "CONFIRMED" });
  });

  it("RN-166: an incident about an adoption carries the pet, the date of the request and the adoption's status", async () => {
    const { petId, visitId } = await visitToDiana();
    const requestedAt = new Date("2026-11-22T09:30:00.000Z");
    const { rows } = await getPool().query<{ id: number }>(
      `INSERT INTO "Adoption" (adopter_id, pet_id, visit_id, questionnaire_answers, created_at) VALUES ($1, $2, $3, '{}', $4) RETURNING id`,
      [adopter.id, petId, visitId, requestedAt],
    );
    await incident(shelter.id, adopter.id, { adoptionId: rows[0]?.id ?? 0 });

    const [found] = await listed();

    expect(found?.context).toEqual({ kind: "ADOPTION", petName: "Diana", date: requestedAt.toISOString(), status: "PENDING" });
  });

  it("RN-166: an incident without a visit or an adoption has no context", async () => {
    await incident(adopter.id, shelter.id);

    const [found] = await listed();

    expect(found?.context).toBeNull();
  });
});
