import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getConfig } from "../../src/server/config.js";
import { getPool } from "../../src/server/db/pool.js";
import { sessionCookie } from "../helpers/auth.js";
import { truncateAll } from "../helpers/db.js";
import { createAdopter, createPet, createShelter, createVisit, createVisitSlot, type CreatedUser } from "../helpers/factories.js";

const DAY = 24 * 60 * 60 * 1000;

interface ListedVisit {
  id: number;
  status: string;
  adoptionDeadline: string | null;
  respondBy: string | null;
}

let shelter: CreatedUser;
let adopter: CreatedUser;
let cookie: string;

async function listVisits(): Promise<ListedVisit[]> {
  const res = await request(createApp()).get("/api/adopter/visits").set("Cookie", cookie);
  expect(res.status).toBe(200);
  return res.body.visits as ListedVisit[];
}

const byId = (visits: ListedVisit[], id: number): ListedVisit => {
  const found = visits.find((v) => v.id === id);
  if (!found) throw new Error(`visit ${String(id)} not listed`);
  return found;
};

/** A visit of the adopter to a new pet, in a slot starting at `startsAt`; returns its id and pet. */
async function visit(startsAt: Date, status: "PENDING" | "CONFIRMED" = "PENDING"): Promise<{ id: number; petId: number }> {
  const pet = await createPet({ shelterId: shelter.id, name: "Luna" });
  const slot = await createVisitSlot({ shelterId: shelter.id, startsAt });
  const { id } = await createVisit({ adopterId: adopter.id, shelterId: shelter.id, petId: pet.id, slotId: slot.id, status });
  return { id, petId: pet.id };
}

const setStatus = (id: number, set: string) => getPool().query(`UPDATE "Visit" SET ${set} WHERE id = $1`, [id]);
const complete = (id: number) => setStatus(id, "status = 'COMPLETED', attendance_marked_by = 'SYSTEM', attendance_marked_at = now()");

/** The instant Postgres gives for `date` plus the configured months (RN-116 counts months as Postgres does). */
async function plusMonths(date: Date, months: number): Promise<string> {
  const { rows } = await getPool().query<{ at: Date }>(`SELECT $1::timestamptz + make_interval(months => $2) AS at`, [date, months]);
  return rows[0]?.at.toISOString() ?? "";
}

async function createdAt(id: number): Promise<Date> {
  const { rows } = await getPool().query<{ createdAt: Date }>(`SELECT created_at AS "createdAt" FROM "Visit" WHERE id = $1`, [id]);
  const row = rows[0];
  if (!row) throw new Error("visit not found");
  return row.createdAt;
}

beforeEach(async () => {
  await truncateAll();
  shelter = await createShelter({ name: "Huellas" });
  adopter = await createAdopter();
  cookie = await sessionCookie(adopter.id);
});

describe("T-47 GET /api/adopter/visits: deadlines of each visit", () => {
  it("RN-116: a completed visit tells until when it allows requesting the adoption", async () => {
    const startsAt = new Date(Date.now() - 5 * DAY);
    const { id } = await visit(startsAt, "CONFIRMED");
    await complete(id);

    const listed = byId(await listVisits(), id);

    expect(listed.adoptionDeadline).toBe(await plusMonths(startsAt, getConfig().rules.visitValidityForAdoptionMonths));
    expect(listed.respondBy).toBeNull();
  });

  it("RN-116: a completed visit already out of its validity still returns its (past) deadline", async () => {
    const startsAt = new Date(Date.now() - 70 * DAY);
    const { id } = await visit(startsAt, "CONFIRMED");
    await complete(id);

    const listed = byId(await listVisits(), id);

    expect(listed.adoptionDeadline).toBe(await plusMonths(startsAt, getConfig().rules.visitValidityForAdoptionMonths));
    expect(new Date(listed.adoptionDeadline ?? "").getTime()).toBeLessThan(Date.now());
  });

  it("RN-94: a pending request tells until when the shelter has to answer it", async () => {
    const { id } = await visit(new Date(Date.now() + 5 * DAY));
    const hours = getConfig().rules.visitResponseDeadlineHours;

    const listed = byId(await listVisits(), id);

    expect(listed.respondBy).toBe(new Date((await createdAt(id)).getTime() + hours * 60 * 60 * 1000).toISOString());
    expect(listed.adoptionDeadline).toBeNull();
  });

  it("RN-94: a pending request whose answer deadline has passed still returns it", async () => {
    const { id } = await visit(new Date(Date.now() + 5 * DAY));
    await setStatus(id, "created_at = now() - interval '10 days'");

    const listed = byId(await listVisits(), id);

    expect(new Date(listed.respondBy ?? "").getTime()).toBeLessThan(Date.now());
  });

  it("RN-94, RN-116: confirmed and closed visits have neither deadline", async () => {
    const confirmed = await visit(new Date(Date.now() + 5 * DAY), "CONFIRMED");
    const rejected = await visit(new Date(Date.now() + 6 * DAY));
    await setStatus(rejected.id, "status = 'REJECTED', responded_at = now(), rejection_reason = 'No.'");
    const noShow = await visit(new Date(Date.now() - 3 * DAY), "CONFIRMED");
    await setStatus(noShow.id, "status = 'NO_SHOW', attendance_marked_by = 'SHELTER', attendance_marked_at = now()");
    const expired = await visit(new Date(Date.now() + 7 * DAY));
    await setStatus(expired.id, "status = 'EXPIRED'");

    const visits = await listVisits();

    for (const { id } of [confirmed, rejected, noShow, expired]) {
      expect(byId(visits, id)).toEqual(expect.objectContaining({ adoptionDeadline: null, respondBy: null }));
    }
  });

  it("RN-116: the adoption deadline shown agrees with the adoption eligibility (T-52)", async () => {
    const months = getConfig().rules.visitValidityForAdoptionMonths;
    // One visit just inside the validity and one just outside it, measured with the same Postgres month.
    const inside = new Date(new Date(await plusMonths(new Date(), -months)).getTime() + DAY);
    const outside = new Date(new Date(await plusMonths(new Date(), -months)).getTime() - DAY);

    for (const startsAt of [inside, outside]) {
      const { id, petId } = await visit(startsAt, "CONFIRMED");
      await complete(id);

      const deadline = byId(await listVisits(), id).adoptionDeadline;
      const res = await request(createApp()).get(`/api/adopter/pets/${String(petId)}/adoption-eligibility`).set("Cookie", cookie);

      expect(res.status).toBe(200);
      const withinDeadline = new Date(deadline ?? "").getTime() >= Date.now();
      expect(res.body.eligibility.canRequest).toBe(withinDeadline);
      expect(res.body.eligibility.reason).toBe(withinDeadline ? null : "VISIT_EXPIRED");
    }
  });
});
