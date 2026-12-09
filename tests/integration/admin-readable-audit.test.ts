import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getPool } from "../../src/server/db/pool.js";
import { hashPassword } from "../../src/server/services/passwords.js";
import { sessionCookie } from "../helpers/auth.js";
import { truncateAll } from "../helpers/db.js";
import { createAdmin, createAdopter, createPet, createShelter, createVisit, createVisitSlot, type CreatedUser } from "../helpers/factories.js";

let admin: CreatedUser;
let shelter: CreatedUser;
let adopter: CreatedUser;
let cookie: string;

const PASSWORD = "Contraseña-segura-1";

const get = (url: string) => request(createApp()).get(`/api/admin${url}`).set("Cookie", cookie);

async function log(actor: number | null, action: string, entityType: string | null, entityId: number | null): Promise<void> {
  await getPool().query(`INSERT INTO "Audit_log" (actor_user_id, action, entity_type, entity_id) VALUES ($1, $2, $3, $4)`, [actor, action, entityType, entityId]);
}

interface Entry {
  action: string;
  entityId: number | null;
  actorName: string;
  entityLabel: string | null;
}

async function entries(): Promise<Entry[]> {
  const res = await get("/audit-log");
  expect(res.status).toBe(200);
  return res.body.entries as Entry[];
}

beforeEach(async () => {
  await truncateAll();
  admin = await createAdmin();
  cookie = await sessionCookie(admin.id);
  shelter = await createShelter({ name: "Can Solo" });
  adopter = await createAdopter({ firstName: "Ane", lastName: "Etxeberria" });
});

/** The catalogues survive truncateAll (they come with the schema), so remove the species and breed added below. */
afterEach(async () => {
  await getPool().query(`DELETE FROM "Breed" WHERE species_id IN (SELECT id FROM "Species" WHERE name = 'Hurón')`);
  await getPool().query(`DELETE FROM "Species" WHERE name = 'Hurón'`);
});

describe("T-59 CU-43 readable audit log", () => {
  it("RN-208: each entry carries the name of its actor: shelter, adopter, administrator, or 'Sistema' for automatic actions", async () => {
    await log(shelter.id, "PET_CREATED", null, null);
    await log(adopter.id, "PROFILE_UPDATED", null, null);
    await log(admin.id, "SHELTER_VALIDATED", null, null);
    await log(null, "VISIT_EXPIRED", null, null);

    const names = (await entries()).map((e) => [e.action, e.actorName]);

    expect(names).toEqual([
      ["VISIT_EXPIRED", "Sistema"],
      ["SHELTER_VALIDATED", "Administración"],
      ["PROFILE_UPDATED", "Ane Etxeberria"],
      ["PET_CREATED", "Can Solo"],
    ]);
  });

  it("RN-208: a visit, an adoption or a pet is labelled with the pet's name", async () => {
    const pet = await createPet({ shelterId: shelter.id, name: "Diana" });
    const slot = await createVisitSlot({ shelterId: shelter.id });
    const visit = await createVisit({ adopterId: adopter.id, shelterId: shelter.id, petId: pet.id, slotId: slot.id });
    const { rows } = await getPool().query<{ id: number }>(
      `INSERT INTO "Adoption" (adopter_id, pet_id, visit_id, questionnaire_answers) VALUES ($1, $2, $3, '{}') RETURNING id`,
      [adopter.id, pet.id, visit.id],
    );
    await log(shelter.id, "PET_CREATED", "Pet", pet.id);
    await log(shelter.id, "VISIT_CONFIRMED", "Visit", visit.id);
    await log(adopter.id, "ADOPTION_REQUESTED", "Adoption", rows[0]?.id ?? 0);

    const labels = (await entries()).map((e) => [e.action, e.entityLabel]);

    expect(labels).toEqual([
      ["ADOPTION_REQUESTED", "Diana"],
      ["VISIT_CONFIRMED", "Diana"],
      ["PET_CREATED", "Diana"],
    ]);
  });

  it("RN-208: shelters, accounts, profiles, suspensions, blocks and catalogues are labelled with their name", async () => {
    const { rows: suspension } = await getPool().query<{ id: number }>(`INSERT INTO "Suspension" (user_id, reason) VALUES ($1, 'OTHER') RETURNING id`, [adopter.id]);
    const { rows: block } = await getPool().query<{ id: number }>(
      `INSERT INTO "Block" (shelter_id, adopter_id, reason) VALUES ($1, $2, 'OTHER') RETURNING id`,
      [shelter.id, adopter.id],
    );
    const { rows: species } = await getPool().query<{ id: number }>(`INSERT INTO "Species" (name) VALUES ('Hurón') RETURNING id`);
    const { rows: breed } = await getPool().query<{ id: number }>(`INSERT INTO "Breed" (species_id, name) VALUES ($1, 'Albino') RETURNING id`, [species[0]?.id]);
    await log(admin.id, "SHELTER_VALIDATED", "Shelter", shelter.id);
    await log(adopter.id, "PASSWORD_CHANGED", "App_user", adopter.id);
    await log(adopter.id, "PROFILE_UPDATED", "Adopter", adopter.id);
    await log(adopter.id, "PREFERENCES_UPDATED", "Adopter_preferences", adopter.id);
    await log(admin.id, "ACCOUNT_SUSPENDED", "Suspension", suspension[0]?.id ?? 0);
    await log(shelter.id, "ADOPTER_BLOCKED", "Block", block[0]?.id ?? 0);
    await log(admin.id, "SPECIES_CREATED", "Species", species[0]?.id ?? 0);
    await log(admin.id, "BREED_CREATED", "Breed", breed[0]?.id ?? 0);

    const labels = (await entries()).map((e) => [e.action, e.entityLabel]);

    expect(labels).toEqual([
      ["BREED_CREATED", "Albino"],
      ["SPECIES_CREATED", "Hurón"],
      ["ADOPTER_BLOCKED", "Ane Etxeberria"],
      ["ACCOUNT_SUSPENDED", "Ane Etxeberria"],
      ["PREFERENCES_UPDATED", "Ane Etxeberria"],
      ["PROFILE_UPDATED", "Ane Etxeberria"],
      ["PASSWORD_CHANGED", "Ane Etxeberria"],
      ["SHELTER_VALIDATED", "Can Solo"],
    ]);
  });

  it("RN-208: an entry without an element, or whose element does not exist, has no label but keeps its id", async () => {
    await log(null, "LOGIN_FAILED", null, null);
    await log(shelter.id, "VISIT_CONFIRMED", "Visit", 999);

    expect((await entries()).map((e) => [e.entityId, e.entityLabel])).toEqual([
      [999, null],
      [null, null],
    ]);
  });

  it("RN-210: a deleted account shows its anonymised name, never the old one", async () => {
    const leaving = await createAdopter({ firstName: "Iker", lastName: "Goñi", passwordHash: await hashPassword(PASSWORD) });
    await log(leaving.id, "PROFILE_UPDATED", "Adopter", leaving.id);
    const deleted = await request(createApp()).post("/api/auth/delete-account").set("Cookie", await sessionCookie(leaving.id)).send({ password: PASSWORD });
    expect(deleted.status).toBe(204);

    const entry = (await entries()).find((e) => e.action === "PROFILE_UPDATED");

    expect(entry).toEqual(expect.objectContaining({ actorName: "Usuario eliminado", entityLabel: "Usuario eliminado" }));
  });
});
