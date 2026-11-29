import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getConfig } from "../../src/server/config.js";
import { getPool } from "../../src/server/db/pool.js";
import { sessionCookie } from "../helpers/auth.js";
import { truncateAll } from "../helpers/db.js";
import { createAdmin, createAdopter, createPet, createShelter, createVisit, createVisitSlot, type CreatedUser } from "../helpers/factories.js";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** RN-105, RN-106: hours after the visit during which the no-show can be marked. */
const AUTO_COMPLETE_HOURS = getConfig().rules.visitAutoCompleteHours;

let shelter: CreatedUser;

const get = async (path: string, userId: number) => request(createApp()).get(path).set("Cookie", await sessionCookie(userId));

/** A main photo (position 1) and a second one for the pet. */
async function photos(petId: number): Promise<void> {
  await getPool().query(`INSERT INTO "Pet_photo" (pet_id, path, position) VALUES ($1, '/uploads/main.jpg', 1), ($1, '/uploads/second.jpg', 2)`, [petId]);
}

/** An adoption of `petId` by a new adopter, after a completed visit, with that status and request date. */
async function adoption(petId: number, status: "PENDING" | "APPROVED" | "REJECTED", requestedAt = new Date(), shelterId = shelter.id): Promise<number> {
  const adopter = await createAdopter();
  const slot = await createVisitSlot({ shelterId, startsAt: new Date(Date.now() - 10 * DAY) });
  const visit = await createVisit({ adopterId: adopter.id, shelterId, petId, slotId: slot.id, status: "CONFIRMED" });
  await getPool().query(`UPDATE "Visit" SET status = 'COMPLETED', attendance_marked_by = 'SYSTEM', attendance_marked_at = now() WHERE id = $1`, [visit.id]);
  const { rows } = await getPool().query<{ id: number }>(
    `INSERT INTO "Adoption" (adopter_id, pet_id, visit_id, questionnaire_answers, status, created_at, decided_at, rejection_reason)
     VALUES ($1, $2, $3, '{}', $4, $5, CASE WHEN $4 <> 'PENDING' THEN now() END, CASE WHEN $4 = 'REJECTED' THEN 'Otro hogar' END) RETURNING id`,
    [adopter.id, petId, visit.id, status, requestedAt],
  );
  return rows[0]?.id ?? 0;
}

/** A confirmed visit to a new pet of `shelterId`, in a one-hour slot starting at `startsAt`. */
async function confirmedVisit(startsAt: Date, shelterId = shelter.id, petName = "Luna"): Promise<number> {
  const adopter = await createAdopter({ firstName: "Ane", lastName: "Etxeberria" });
  const pet = await createPet({ shelterId, name: petName });
  const slot = await createVisitSlot({ shelterId, startsAt });
  return (await createVisit({ adopterId: adopter.id, shelterId, petId: pet.id, slotId: slot.id, status: "CONFIRMED" })).id;
}

beforeEach(async () => {
  await truncateAll();
  shelter = await createShelter({ name: "Huellas" });
});

describe("T-58 CU-22 GET /api/shelter/adoptions · adoptions to decide", () => {
  it("CU-22, CU-28: groups the shelter's PENDING adoptions by pet, with main photo, candidates and the oldest request, oldest first", async () => {
    const luna = await createPet({ shelterId: shelter.id, name: "Luna" });
    const toby = await createPet({ shelterId: shelter.id, name: "Toby" });
    await photos(luna.id);
    const oldest = new Date(Date.now() - 5 * DAY);
    await adoption(luna.id, "PENDING", new Date(Date.now() - 1 * DAY));
    await adoption(luna.id, "PENDING", oldest);
    await adoption(luna.id, "REJECTED", new Date(Date.now() - 9 * DAY));
    await adoption(toby.id, "PENDING", new Date(Date.now() - 6 * DAY));
    const other = await createShelter();
    await adoption((await createPet({ shelterId: other.id })).id, "PENDING", new Date(), other.id);

    const res = await get("/api/shelter/adoptions", shelter.id);

    expect(res.status).toBe(200);
    expect(res.body.pendingByPet).toEqual([
      { petId: toby.id, petName: "Toby", photoUrl: null, candidates: 1, oldestRequestAt: expect.any(String) },
      { petId: luna.id, petName: "Luna", photoUrl: "/uploads/main.jpg", candidates: 2, oldestRequestAt: oldest.toISOString() },
    ]);
  });

  it("CU-22: without pending adoptions the list is empty and the approved ones stay in their own list", async () => {
    const pet = await createPet({ shelterId: shelter.id });
    await adoption(pet.id, "APPROVED");

    const res = await get("/api/shelter/adoptions", shelter.id);

    expect(res.status).toBe(200);
    expect(res.body.pendingByPet).toEqual([]);
    expect(res.body.adoptions).toHaveLength(1);
  });
});

describe("T-58 CU-22 GET /api/shelter/visits/attendance · no-shows to mark", () => {
  it("RN-105: lists the confirmed visits already over whose no-show can still be marked, the closest deadline first", async () => {
    const endedRecently = new Date(Date.now() - 3 * HOUR);
    const recent = await confirmedVisit(endedRecently, shelter.id, "Luna");
    const older = await confirmedVisit(new Date(Date.now() - 30 * HOUR), shelter.id, "Toby");
    await confirmedVisit(new Date(Date.now() - (AUTO_COMPLETE_HOURS + 2) * HOUR));
    await confirmedVisit(new Date(Date.now() - 30 * 60 * 1000));
    await confirmedVisit(new Date(Date.now() + 2 * DAY));
    const completed = await confirmedVisit(new Date(Date.now() - 5 * HOUR));
    await getPool().query(`UPDATE "Visit" SET status = 'COMPLETED', attendance_marked_by = 'SYSTEM', attendance_marked_at = now() WHERE id = $1`, [completed]);
    await confirmedVisit(new Date(Date.now() - 3 * HOUR), (await createShelter()).id);

    const res = await get("/api/shelter/visits/attendance", shelter.id);

    expect(res.status).toBe(200);
    expect(res.body.visits.map((v: { id: number }) => v.id)).toEqual([older, recent]);
    const endsAt = new Date(endedRecently.getTime() + HOUR);
    expect(res.body.visits[1]).toEqual({
      id: recent,
      status: "CONFIRMED",
      petId: expect.any(Number),
      petName: "Luna",
      adopterId: expect.any(Number),
      adopterName: "Ane Etxeberria",
      startsAt: endedRecently.toISOString(),
      endsAt: endsAt.toISOString(),
      markBy: new Date(endsAt.getTime() + AUTO_COMPLETE_HOURS * HOUR).toISOString(),
    });
  });

  it("CU-22: needs a session and the shelter role", async () => {
    const app = createApp();
    expect((await request(app).get("/api/shelter/visits/attendance")).status).toBe(401);
    for (const other of [(await createAdopter()).id, (await createAdmin()).id]) {
      expect((await get("/api/shelter/visits/attendance", other)).status).toBe(403);
    }
  });
});

describe("T-58 CU-14 GET /api/shelter/pets · photo and pending requests", () => {
  it("CU-14, CU-28: each pet carries its main photo and how many adoption requests are pending", async () => {
    const luna = await createPet({ shelterId: shelter.id, name: "Luna" });
    const toby = await createPet({ shelterId: shelter.id, name: "Toby" });
    await photos(luna.id);
    await adoption(luna.id, "PENDING");
    await adoption(luna.id, "PENDING");
    await adoption(luna.id, "REJECTED");

    const res = await get("/api/shelter/pets", shelter.id);

    expect(res.status).toBe(200);
    const byId = new Map(res.body.pets.map((p: { id: number }) => [p.id, p]));
    expect(byId.get(luna.id)).toMatchObject({ photoUrl: "/uploads/main.jpg", pendingAdoptions: 2 });
    expect(byId.get(toby.id)).toMatchObject({ photoUrl: null, pendingAdoptions: 0 });
  });
});

describe("T-58 CU-04 GET /api/auth/me · shelter validation", () => {
  it("RN-22: a shelter's session tells its validation status", async () => {
    const pending = await createShelter({ validationStatus: "PENDING" });

    expect((await get("/api/auth/me", pending.id)).body.user).toMatchObject({ role: "SHELTER", shelterValidationStatus: "PENDING" });
    expect((await get("/api/auth/me", shelter.id)).body.user).toMatchObject({ shelterValidationStatus: "VALIDATED" });
  });

  it("RN-22: other roles do not carry a validation status", async () => {
    const adopter = await createAdopter();

    expect((await get("/api/auth/me", adopter.id)).body.user).not.toHaveProperty("shelterValidationStatus");
  });
});
