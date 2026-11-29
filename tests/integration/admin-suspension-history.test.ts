import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getPool } from "../../src/server/db/pool.js";
import { sessionCookie } from "../helpers/auth.js";
import { truncateAll } from "../helpers/db.js";
import { createAdmin, createAdopter, type CreatedUser } from "../helpers/factories.js";

let adopter: CreatedUser;
let cookie: string;

async function suspension(reason: string, detail: string | null, startedAt: string, endedAt: string | null): Promise<void> {
  await getPool().query(`INSERT INTO "Suspension" (user_id, reason, detail, started_at, ended_at) VALUES ($1, $2, $3, $4, $5)`, [
    adopter.id,
    reason,
    detail,
    startedAt,
    endedAt,
  ]);
}

async function historyOf(userId: number): Promise<unknown> {
  const res = await request(createApp()).get("/api/admin/users").set("Cookie", cookie);
  expect(res.status).toBe(200);
  return (res.body.users as { id: number; suspensionHistory: unknown }[]).find((u) => u.id === userId)?.suspensionHistory;
}

beforeEach(async () => {
  await truncateAll();
  cookie = await sessionCookie((await createAdmin()).id);
  adopter = await createAdopter();
});

describe("T-59 CU-40 suspension history", () => {
  it("RN-156: each account lists all its suspensions, newest first, with their start and end", async () => {
    await suspension("FRAUD", "Datos falsos", "2026-10-01T10:00:00.000Z", "2026-10-05T10:00:00.000Z");
    await suspension("OTHER", null, "2026-11-01T10:00:00.000Z", null);

    expect(await historyOf(adopter.id)).toEqual([
      { reason: "OTHER", detail: null, startedAt: "2026-11-01T10:00:00.000Z", endedAt: null },
      { reason: "FRAUD", detail: "Datos falsos", startedAt: "2026-10-01T10:00:00.000Z", endedAt: "2026-10-05T10:00:00.000Z" },
    ]);
  });

  it("RN-156: an account never suspended has an empty history", async () => {
    expect(await historyOf(adopter.id)).toEqual([]);
  });
});
