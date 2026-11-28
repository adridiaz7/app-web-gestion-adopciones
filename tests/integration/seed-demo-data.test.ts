import { readFileSync } from "node:fs";
import pg from "pg";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getPool } from "../../src/server/db/pool.js";
import { sessionCookie } from "../helpers/auth.js";
import { truncateAll } from "../helpers/db.js";

/**
 * T-57: the demo data of db/seed.sql. Unlike every other integration test, this one is about
 * the seed itself, so it loads db/seed.sql into the (emptied) test database.
 */

const SEED_FILE = new URL("../../db/seed.sql", import.meta.url);
const TXIKI_CIF = "G20123456";

async function loadSeed(): Promise<void> {
  await truncateAll();
  const client = new pg.Client({ connectionString: process.env["DATABASE_URL"] });
  await client.connect();
  try {
    await client.query(readFileSync(SEED_FILE, "utf8"));
  } finally {
    await client.end();
  }
}

async function userId(email: string): Promise<number> {
  const { rows } = await getPool().query<{ id: number }>(`SELECT id::int FROM "App_user" WHERE email = $1`, [email]);
  const row = rows[0];
  if (!row) throw new Error(`No demo account ${email}`);
  return row.id;
}

/** Rows of a table whose created_at goes against their id (a later id, an earlier date). */
async function outOfOrder(table: string, sameGroup: string): Promise<number> {
  const { rows } = await getPool().query<{ n: number }>(
    `SELECT count(*)::int AS n FROM ${pg.escapeIdentifier(table)} a
       JOIN ${pg.escapeIdentifier(table)} b ON ${sameGroup} AND a.id < b.id AND a.created_at > b.created_at`,
  );
  return rows[0]?.n ?? -1;
}

beforeAll(loadSeed);

describe("T-57: coherent demo data", () => {
  it("T-57: the messages of every conversation are inserted in chronological order", async () => {
    const { rows } = await getPool().query<{ n: number }>(`SELECT count(*)::int AS n FROM "Message"`);
    expect(rows[0]?.n).toBeGreaterThan(0);
    expect(await outOfOrder("Message", "a.conversation_id = b.conversation_id")).toBe(0);
  });

  it("T-57: in Ane's chat with Can Solo, her question comes before the shelter's answer", async () => {
    const { rows } = await getPool().query<{ sender: string }>(
      `SELECT CASE WHEN m.sender_id = c.adopter_id THEN 'ADOPTER' ELSE 'SHELTER' END AS sender
         FROM "Message" m
         JOIN "Conversation" c ON c.id = m.conversation_id
         JOIN "App_user" u ON u.id = c.adopter_id AND u.email = 'adoptante@lagun.test'
         JOIN "Shelter" s ON s.user_id = c.shelter_id AND s.cif = 'G48123457'
        ORDER BY m.id`,
    );
    expect(rows.map((row) => row.sender)).toEqual(["ADOPTER", "SHELTER", "ADOPTER", "SHELTER"]);
  });

  it("T-57, CU-10: Ane has 3 or 4 compatible pets left to rate in discover mode", async () => {
    const ane = await userId("adoptante@lagun.test");
    const res = await request(createApp()).get("/api/adopter/discover").set("Cookie", await sessionCookie(ane));
    expect(res.status).toBe(200);
    const { remaining } = res.body as { remaining: number };
    expect(remaining).toBeGreaterThanOrEqual(3);
    expect(remaining).toBeLessThanOrEqual(4);
  });

  it("T-57: Protectora Txiki and its pets are no longer in the seed", async () => {
    // T-60 gives the account protectora@lagun.test to another shelter: it may exist, but not as Txiki.
    const { rows } = await getPool().query<{ n: number }>(
      `SELECT (SELECT count(*) FROM "Shelter" WHERE cif = $1 OR name = 'Protectora Txiki')
            + (SELECT count(*) FROM "Pet" WHERE name IN ('Txuri', 'Beltza', 'Mitxi', 'Urdin')) AS n`,
      [TXIKI_CIF],
    );
    expect(Number(rows[0]?.n)).toBe(0);
  });

  it("T-57: Ane keeps a completed, a confirmed and a pending visit, each in a different shelter", async () => {
    // At least one visit of each state, so that one of each can be picked in three different shelters.
    const { rows } = await getPool().query<{ found: boolean }>(
      `SELECT EXISTS (
         SELECT 1
           FROM "App_user" u
           JOIN "Visit" done    ON done.adopter_id = u.id    AND done.status = 'COMPLETED'
           JOIN "Visit" next    ON next.adopter_id = u.id    AND next.status = 'CONFIRMED'
           JOIN "Visit" pending ON pending.adopter_id = u.id AND pending.status = 'PENDING'
          WHERE u.email = 'adoptante@lagun.test'
            AND done.shelter_id <> next.shelter_id
            AND done.shelter_id <> pending.shelter_id
            AND next.shelter_id <> pending.shelter_id) AS found`,
    );
    expect(rows[0]?.found).toBe(true);
  });

  it("T-57: messages, notifications and audit entries happen in the past and in daytime (Madrid)", async () => {
    // The only exception is Ane's pending visit request, made at the reset (T-55): see seed.sql.
    const { rows } = await getPool().query<{ source: string; hour: number; future: boolean }>(
      `SELECT source, extract(hour FROM at AT TIME ZONE 'Europe/Madrid')::int AS hour, at > now() AS future
         FROM (SELECT 'Message' AS source, created_at AS at FROM "Message"
               UNION ALL SELECT 'Notification', created_at FROM "Notification"
               UNION ALL SELECT 'Audit_log ' || action, created_at FROM "Audit_log"
                WHERE NOT (action = 'VISIT_REQUESTED'
                           AND entity_id IN (SELECT id FROM "Visit" WHERE status = 'PENDING'))) t`,
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row, row.source).toMatchObject({ future: false });
      expect(row.hour, row.source).toBeGreaterThanOrEqual(8);
      expect(row.hour, row.source).toBeLessThanOrEqual(21);
    }
  });

  it("T-57, T-55: the pending visit requests (Ane's) are still made at the reset, with almost the 24 h of RN-94 left", async () => {
    const { rows } = await getPool().query<{ fresh: boolean }>(
      `SELECT v.created_at > now() - interval '10 minutes' AS fresh FROM "Visit" v WHERE v.status = 'PENDING'`,
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row).toEqual({ fresh: true });
  });

  it("T-57, CU-39: at least one shelter awaits validation, all of them with their CIF and complete data", async () => {
    const admin = await userId("admin@lagun.test");
    const res = await request(createApp()).get("/api/admin/shelters?status=PENDING").set("Cookie", await sessionCookie(admin));
    expect(res.status).toBe(200);
    const { shelters } = res.body as { shelters: { id: number; cif: string }[] };
    expect(shelters.length).toBeGreaterThan(0);

    for (const pending of shelters) {
      expect(pending.cif).toMatch(/^G\d{8}$/);
      const { rows } = await getPool().query(
        `SELECT s.description, s.contact_email, s.opening_hours, s.validated_at, u.email_verified_at
           FROM "Shelter" s JOIN "App_user" u ON u.id = s.user_id WHERE s.user_id = $1`,
        [pending.id],
      );
      expect(rows[0], pending.cif).toMatchObject({
        description: expect.any(String),
        contact_email: expect.any(String),
        opening_hours: expect.any(String),
        validated_at: null,
        email_verified_at: expect.any(Date),
      });
    }
  });

  it("T-57, CU-37, RN-165, RN-166: OPEN incidents between an adopter and a shelter of the demo, each about a visit between them", async () => {
    const { rows } = await getPool().query<{ roles: string; linked: boolean; past: boolean }>(
      `SELECT ru.role || '>' || du.role AS roles,
              EXISTS (SELECT 1 FROM "Visit" v WHERE v.id = i.visit_id
                         AND v.adopter_id IN (i.reporter_id, i.reported_id)
                         AND v.shelter_id IN (i.reporter_id, i.reported_id)) AS linked,
              i.created_at < now() AS past
         FROM "Incident" i
         JOIN "App_user" ru ON ru.id = i.reporter_id AND ru.deleted_at IS NULL
         JOIN "App_user" du ON du.id = i.reported_id AND du.deleted_at IS NULL
        WHERE i.status = 'OPEN'`,
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(["ADOPTER>SHELTER", "SHELTER>ADOPTER"]).toContain(row.roles);
      expect(row).toMatchObject({ linked: true, past: true });
    }
  });

  it("T-57, CU-43: the audit entries are inserted in chronological order", async () => {
    const { rows } = await getPool().query<{ n: number }>(`SELECT count(*)::int AS n FROM "Audit_log"`);
    expect(rows[0]?.n).toBeGreaterThan(0);
    expect(await outOfOrder("Audit_log", "true")).toBe(0);
  });
});
