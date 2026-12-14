import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";

const LOGIN = "/api/auth/login";
const BODY = { email: "nadie@example.test", password: "otra contraseña" };

/** Builds an app with TRUST_PROXY set (the config is read once per module load). */
async function appWithTrustProxy(value: string | undefined) {
  vi.resetModules();
  if (value === undefined) vi.stubEnv("TRUST_PROXY", "");
  else vi.stubEnv("TRUST_PROXY", value);
  const { createApp } = await import("../../src/server/app.js");
  return createApp();
}

async function failTenTimes(app: Awaited<ReturnType<typeof appWithTrustProxy>>, ip: string): Promise<void> {
  for (let i = 0; i < 10; i++) {
    await request(app).post(LOGIN).set("X-Forwarded-For", ip).send(BODY);
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("T-66 RN-179: login attempts counter behind a reverse proxy", () => {
  it("RN-179: with TRUST_PROXY=1, each client IP in X-Forwarded-For has its own counter", async () => {
    const app = await appWithTrustProxy("1");
    await failTenTimes(app, "203.0.113.1");

    const blocked = await request(app).post(LOGIN).set("X-Forwarded-For", "203.0.113.1").send(BODY);
    const other = await request(app).post(LOGIN).set("X-Forwarded-For", "203.0.113.2").send(BODY);

    expect(blocked.status).toBe(429);
    expect(other.status).toBe(401);
  });

  it("RN-179: by default X-Forwarded-For is ignored, so all requests share one counter", async () => {
    const app = await appWithTrustProxy(undefined);
    await failTenTimes(app, "203.0.113.1");

    const other = await request(app).post(LOGIN).set("X-Forwarded-For", "203.0.113.2").send(BODY);

    expect(other.status).toBe(429);
  });
});
