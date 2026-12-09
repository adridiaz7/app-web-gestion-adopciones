import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getPool } from "../../src/server/db/pool.js";
import { hashPassword } from "../../src/server/services/passwords.js";
import { sessionCookie } from "../helpers/auth.js";
import { truncateAll } from "../helpers/db.js";
import { captureEmails } from "../helpers/emails.js";
import { createAdopter, type CreatedUser } from "../helpers/factories.js";

const PASSWORD = "contraseña actual";
const NEW_PASSWORD = "contraseña nueva y larga";
const EMAIL_SENT = "Te hemos enviado un enlace al email nuevo. El cambio se hará cuando lo abras.";

let adopter: CreatedUser;
let cookie: string;
let passwordHash: string;

const post = (path: string, body: object, as: string = cookie) => request(createApp()).post(path).set("Cookie", as).send(body);
const changePassword = (body: object, as: string = cookie) => post("/api/auth/change-password", body, as);
const changeEmail = (body: object, as: string = cookie) => post("/api/auth/change-email", body, as);

const sessionCount = async (userId: number): Promise<number> =>
  (await getPool().query(`SELECT 1 FROM "Session" WHERE user_id = $1`, [userId])).rowCount ?? 0;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(async () => {
  await truncateAll();
  adopter = await createAdopter({ email: "ane@example.test", passwordHash });
  cookie = await sessionCookie(adopter.id);
});

describe("T-65 RN-214: changing the password closes the other sessions", () => {
  it("RN-214: closes the other sessions of the account and keeps the current one", async () => {
    const other = await sessionCookie(adopter.id);
    const bystander = await createAdopter({ email: "otra@example.test" });
    await sessionCookie(bystander.id);

    const res = await changePassword({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });

    expect(res.status).toBe(204);
    expect(await sessionCount(adopter.id)).toBe(1);
    expect((await request(createApp()).get("/api/auth/me").set("Cookie", cookie)).status).toBe(200);
    expect((await request(createApp()).get("/api/auth/me").set("Cookie", other)).status).toBe(401);
    expect(await sessionCount(bystander.id)).toBe(1);
  });

  it("RN-214: with a wrong current password no session is closed", async () => {
    await sessionCookie(adopter.id);

    const res = await changePassword({ currentPassword: "otra contraseña", newPassword: NEW_PASSWORD });

    expect(res.status).toBe(400);
    expect(await sessionCount(adopter.id)).toBe(2);
  });
});

describe("T-65 RN-215, RN-216: change the email", () => {
  const printedEmails = captureEmails();

  it("RN-215: requires the current password and sends nothing without it", async () => {
    const wrong = await changeEmail({ currentPassword: "otra contraseña", newEmail: "nueva@example.test" });
    expect(wrong.status).toBe(400);
    expect(wrong.body).toEqual({ error: "La contraseña actual no es correcta." });

    const missing = await changeEmail({ newEmail: "nueva@example.test" });
    expect(missing.status).toBe(400);

    expect(printedEmails()).toBe("");
    expect((await getPool().query(`SELECT 1 FROM "Email_token" WHERE purpose = 'CHANGE_EMAIL'`)).rowCount).toBe(0);
  });

  it("RN-215: a wrong password does not count towards the login attempts limit (RN-179)", async () => {
    const app = createApp(); // the limiter lives per app, so every request must share this one
    for (let i = 0; i < 12; i++) {
      const res = await request(app)
        .post("/api/auth/change-email")
        .set("Cookie", cookie)
        .send({ currentPassword: "otra contraseña", newEmail: "nueva@example.test" });
      expect(res.status).toBe(400);
    }

    const login = await request(app).post("/api/auth/login").send({ email: "ane@example.test", password: PASSWORD });
    expect(login.status).toBe(200);
  });

  it("RN-216: a second request within the wait gets the same answer and sends no new link", async () => {
    await changeEmail({ currentPassword: PASSWORD, newEmail: "primera@example.test" });
    const sentBefore = printedEmails();

    const res = await changeEmail({ currentPassword: PASSWORD, newEmail: "segunda@example.test" });

    expect(res.status).toBe(202);
    expect(res.body).toEqual({ message: EMAIL_SENT });
    expect(printedEmails()).toBe(sentBefore);
    expect(printedEmails()).not.toContain("segunda@example.test");
    const { rows } = await getPool().query<{ new_email: string; revoked_at: Date | null }>(
      `SELECT new_email, revoked_at FROM "Email_token" WHERE purpose = 'CHANGE_EMAIL'`,
    );
    expect(rows).toEqual([{ new_email: "primera@example.test", revoked_at: null }]);
  });

  it("RN-216: once the wait has passed a new link is sent", async () => {
    await changeEmail({ currentPassword: PASSWORD, newEmail: "primera@example.test" });
    await getPool().query(`UPDATE "Email_token" SET created_at = now() - interval '6 minutes' WHERE purpose = 'CHANGE_EMAIL'`);

    await changeEmail({ currentPassword: PASSWORD, newEmail: "segunda@example.test" });

    expect(printedEmails()).toContain("Para: segunda@example.test");
  });
});

describe("T-65 RN-217: the audit log keeps no secrets", () => {
  const printedEmails = captureEmails();

  it("RN-217, RN-209: PASSWORD_CHANGED and EMAIL_CHANGED store no password, hash, token or address", async () => {
    await changePassword({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    await changeEmail({ currentPassword: NEW_PASSWORD, newEmail: "nueva@example.test" });
    const token = /token=([\w-]+)/.exec(printedEmails())?.[1];
    if (!token) throw new Error("no link");
    await request(createApp()).post("/api/auth/confirm-email-change").send({ token });

    const { rows } = await getPool().query<{ action: string; entity_id: string; details: object }>(
      `SELECT action, entity_id, details FROM "Audit_log" ORDER BY id`,
    );
    expect(rows.map((row) => row.action)).toEqual(["PASSWORD_CHANGED", "EMAIL_CHANGED"]);
    const { rows: hashes } = await getPool().query<{ password_hash: string }>(`SELECT password_hash FROM "App_user" WHERE id = $1`, [adopter.id]);
    const stored = JSON.stringify((await getPool().query(`SELECT * FROM "Audit_log"`)).rows);
    for (const secret of [PASSWORD, NEW_PASSWORD, hashes[0]?.password_hash ?? "", token, "ane@example.test", "nueva@example.test"]) {
      expect(stored).not.toContain(secret);
    }
  });
});
