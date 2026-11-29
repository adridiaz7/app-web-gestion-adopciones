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

const get = (url: string) => request(createApp()).get(`/api/admin${url}`).set("Cookie", cookie);

async function visit(petId: number, status: string): Promise<number> {
  const slot = await createVisitSlot({ shelterId: shelter.id, capacity: 5 });
  const { id } = await createVisit({ adopterId: adopter.id, shelterId: shelter.id, petId, slotId: slot.id });
  if (status !== "PENDING") {
    await getPool().query(
      `UPDATE "Visit" SET status = $2, cancelled_by = CASE WHEN $2 = 'CANCELLED' THEN 'ADOPTER' END, cancelled_at = CASE WHEN $2 = 'CANCELLED' THEN now() END WHERE id = $1`,
      [id, status],
    );
  }
  return id;
}

async function adoption(petId: number, visitId: number, status: "PENDING" | "APPROVED" | "REJECTED"): Promise<void> {
  await getPool().query(
    `INSERT INTO "Adoption" (adopter_id, pet_id, visit_id, questionnaire_answers, status, decided_at, rejection_reason)
     VALUES ($1, $2, $3, '{}', $4, CASE WHEN $4 <> 'PENDING' THEN now() END, CASE WHEN $4 = 'REJECTED' THEN 'No encaja' END)`,
    [adopter.id, petId, visitId, status],
  );
}

beforeEach(async () => {
  await truncateAll();
  cookie = await sessionCookie((await createAdmin()).id);
  shelter = await createShelter({ name: "Huellas" });
  adopter = await createAdopter();
});

describe("T-59 counts for the administrator's dialogs", () => {
  it("RN-158: each adopter says how many open visits and adoptions a suspension would void", async () => {
    const luna = await createPet({ shelterId: shelter.id });
    const kira = await createPet({ shelterId: shelter.id });
    const toby = await createPet({ shelterId: shelter.id });
    await visit(luna.id, "PENDING");
    const confirmed = await visit(kira.id, "CONFIRMED");
    await visit(toby.id, "CANCELLED");
    await adoption(luna.id, confirmed, "PENDING");
    await adoption(kira.id, confirmed, "APPROVED");
    await adoption(toby.id, confirmed, "REJECTED");

    const res = await get("/users");

    expect(res.status).toBe(200);
    const users = res.body.users as { id: number; voidedOnSuspension: unknown }[];
    expect(users.find((u) => u.id === adopter.id)?.voidedOnSuspension).toEqual({ visits: 2, adoptions: 2 });
  });

  it("RN-157: a shelter keeps what is in progress, so nothing would be voided", async () => {
    const res = await get("/users");

    const users = res.body.users as { id: number; voidedOnSuspension: unknown }[];
    expect(users.find((u) => u.id === shelter.id)?.voidedOnSuspension).toBeNull();
  });

  it("RN-23, CU-39: each shelter says how many available pets would become visible when validated", async () => {
    const pending = await createShelter({ validationStatus: "PENDING" });
    await createPet({ shelterId: pending.id });
    await createPet({ shelterId: pending.id });
    const unlisted = await createPet({ shelterId: pending.id });
    await getPool().query(`UPDATE "Pet" SET status = 'UNLISTED', unlist_reason = 'OTHER', unlisted_at = now() WHERE id = $1`, [unlisted.id]);
    await createPet({ shelterId: shelter.id });

    const res = await get("/shelters?status=PENDING");

    expect(res.status).toBe(200);
    expect(res.body.shelters).toEqual([expect.objectContaining({ id: pending.id, availablePets: 2, suspended: false })]);
  });

  it("RN-23: a suspended shelter says so, because its pets stay hidden while it is suspended", async () => {
    const pending = await createShelter({ validationStatus: "PENDING" });
    await getPool().query(`INSERT INTO "Suspension" (user_id, reason) VALUES ($1, 'OTHER')`, [pending.id]);

    const res = await get("/shelters?status=PENDING");

    expect(res.body.shelters).toEqual([expect.objectContaining({ id: pending.id, suspended: true })]);
  });

  it("RN-159: the catalogue usage says how many pet records use each species and breed", async () => {
    const { rows } = await getPool().query<{ breedId: number; speciesId: number; otherBreedId: number }>(
      `SELECT b.id AS "breedId", b.species_id AS "speciesId",
              (SELECT id FROM "Breed" WHERE species_id = b.species_id AND id <> b.id ORDER BY id LIMIT 1) AS "otherBreedId"
         FROM "Breed" b ORDER BY b.id LIMIT 1`,
    );
    const { breedId, speciesId, otherBreedId } = rows[0] ?? { breedId: 0, speciesId: 0, otherBreedId: 0 };
    await createPet({ shelterId: shelter.id, breedId });
    await createPet({ shelterId: shelter.id, breedId });
    await createPet({ shelterId: shelter.id, breedId: otherBreedId });

    const res = await get("/catalogue-usage");

    expect(res.status).toBe(200);
    const usage = res.body as { species: { id: number; pets: number }[]; breeds: { id: number; pets: number }[] };
    expect(usage.breeds.find((b) => b.id === breedId)?.pets).toBe(2);
    expect(usage.breeds.find((b) => b.id === otherBreedId)?.pets).toBe(1);
    expect(usage.species.find((s) => s.id === speciesId)?.pets).toBe(3);
    expect(usage.breeds.filter((b) => b.pets === 0).length).toBeGreaterThan(0);
  });

  it("RN-159: only the administrator can read the catalogue usage", async () => {
    const url = "/api/admin/catalogue-usage";
    expect((await request(createApp()).get(url)).status).toBe(401);
    expect((await request(createApp()).get(url).set("Cookie", await sessionCookie(adopter.id))).status).toBe(403);
    expect((await request(createApp()).get(url).set("Cookie", await sessionCookie(shelter.id))).status).toBe(403);
  });
});
