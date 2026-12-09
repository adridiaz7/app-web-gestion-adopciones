import { readFileSync } from "node:fs";
import pg from "pg";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getPool } from "../../src/server/db/pool.js";
import { sessionCookie } from "../helpers/auth.js";
import { truncateAll } from "../helpers/db.js";

/** T-64: the adoption history of the demo seed (loads db/seed.sql into the emptied test database). */
const SEED_FILE = new URL("../../db/seed.sql", import.meta.url);

beforeAll(async () => {
  await truncateAll();
  const client = new pg.Client({ connectionString: process.env["DATABASE_URL"] });
  await client.connect();
  try {
    await client.query(readFileSync(SEED_FILE, "utf8"));
  } finally {
    await client.end();
  }
});

const history = async (email: string) => {
  const { rows } = await getPool().query<{ id: number }>(`SELECT id::int FROM "App_user" WHERE email = $1`, [email]);
  const res = await request(createApp()).get("/api/shelter/adoptions/history").set("Cookie", await sessionCookie(rows[0]?.id ?? 0));
  return res.body.adoptions as { petName: string; status: string; deliveredAt: string; returnedAt: string | null; returnReason: string | null }[];
};

describe("T-64: adoption history in the demo seed", () => {
  it("CU-22, CU-32: Can Solo has a returned adoption (with its reason) and a completed one from last year", async () => {
    const adoptions = await history("cansolo@lagun.test");
    expect(adoptions.map((a) => [a.petName, a.status])).toEqual([
      ["Shiro", "RETURNED"],
      ["Rocky", "COMPLETED"],
    ]);
    expect(adoptions[0]?.returnReason).toEqual(expect.any(String));
  });

  it("CU-22: Rocky's delivery is before 1 January (Madrid), so the history shows two years", async () => {
    const { rows } = await getPool().query<{ older: boolean }>(
      `SELECT a.delivered_at < date_trunc('year', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid' AS older
         FROM "Adoption" a JOIN "Pet" p ON p.id = a.pet_id WHERE p.name = 'Rocky'`,
    );
    expect(rows).toEqual([{ older: true }]);
  });

  it("T-64: no audit entry is older than the account that made it, nor than the validation of its shelter", async () => {
    const { rows } = await getPool().query<{ action: string }>(
      `SELECT l.action FROM "Audit_log" l
         JOIN "App_user" u ON u.id = l.actor_user_id
         LEFT JOIN "Shelter" s ON s.user_id = u.id
        WHERE l.created_at < u.created_at
           OR (l.action <> 'SHELTER_VALIDATED' AND l.created_at < s.validated_at)`,
    );
    expect(rows).toEqual([]);
  });

  it("RN-192: the slots of a shelter never overlap, history included", async () => {
    const { rows } = await getPool().query<{ n: number }>(
      `SELECT count(*)::int AS n FROM "Visit_slot" a JOIN "Visit_slot" b
         ON a.shelter_id = b.shelter_id AND a.id < b.id AND a.starts_at < b.ends_at AND b.starts_at < a.ends_at`,
    );
    expect(rows[0]?.n).toBe(0);
  });

  it("RN-87: no seeded visit is requested less than 48 h ahead", async () => {
    const { rows } = await getPool().query<{ n: number }>(
      `SELECT count(*)::int AS n FROM "Visit" v JOIN "Visit_slot" vs ON vs.id = v.slot_id
        WHERE vs.starts_at - v.created_at < interval '48 hours'`,
    );
    expect(rows[0]?.n).toBe(0);
  });

  it("CU-33: no chat message is older than the first visit request of its conversation", async () => {
    const { rows } = await getPool().query<{ n: number }>(
      `SELECT count(*)::int AS n FROM "Message" m JOIN "Conversation" c ON c.id = m.conversation_id
        WHERE m.created_at < c.created_at`,
    );
    expect(rows[0]?.n).toBe(0);
  });

  it("CU-22: Dogwarts and Entre Bigotes have each one completed adoption", async () => {
    expect((await history("dogwarts@lagun.test")).map((a) => [a.petName, a.status])).toEqual([["Gandalf", "COMPLETED"]]);
    expect((await history("entrebigotes@lagun.test")).map((a) => [a.petName, a.status])).toEqual([["Chewbacca", "COMPLETED"]]);
  });

  it("RN-126, RN-131: delivered pets are ADOPTED and the returned one is AVAILABLE again", async () => {
    const { rows } = await getPool().query<{ name: string; status: string }>(
      `SELECT name, status FROM "Pet" WHERE name IN ('Rocky', 'Gandalf', 'Chewbacca', 'Shiro') ORDER BY name`,
    );
    expect(rows).toEqual([
      { name: "Chewbacca", status: "ADOPTED" },
      { name: "Gandalf", status: "ADOPTED" },
      { name: "Rocky", status: "ADOPTED" },
      { name: "Shiro", status: "AVAILABLE" },
    ]);
  });

  it("RN-114: every adoption of the history follows a completed visit of the same adopter and pet", async () => {
    const { rows } = await getPool().query<{ n: number }>(
      `SELECT count(*)::int AS n FROM "Adoption" a
         JOIN "Visit" v ON v.id = a.visit_id AND v.adopter_id = a.adopter_id AND v.pet_id = a.pet_id AND v.status = 'COMPLETED'
        WHERE a.status IN ('COMPLETED', 'RETURNED') AND a.created_at >= v.attendance_marked_at`,
    );
    expect(rows[0]?.n).toBe(4);
  });
});
