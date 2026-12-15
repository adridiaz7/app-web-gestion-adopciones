import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";

const LOGIN = "/api/auth/login";
const BODY = { email: "nadie@example.test", password: "otra contraseña" };

/** Builds an app with the proxy variables set (the config is read once per module load). */
async function appWith(env: { trustProxy?: string; clientIpHeader?: string }) {
  vi.resetModules();
  vi.stubEnv("TRUST_PROXY", env.trustProxy ?? "");
  vi.stubEnv("CLIENT_IP_HEADER", env.clientIpHeader ?? "");
  const { createApp } = await import("../../src/server/app.js");
  return createApp();
}

type App = Awaited<ReturnType<typeof appWith>>;

function attempt(app: App, headers: Record<string, string>) {
  return request(app).post(LOGIN).set(headers).send(BODY);
}

async function failTenTimes(app: App, headers: Record<string, string>): Promise<void> {
  for (let i = 0; i < 10; i++) await attempt(app, headers);
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("T-67 RN-179: login attempts counter keyed by CLIENT_IP_HEADER", () => {
  it("RN-179: each IP in the configured header has its own counter", async () => {
    const app = await appWith({ clientIpHeader: "cf-connecting-ip" });
    await failTenTimes(app, { "CF-Connecting-IP": "203.0.113.1" });

    const blocked = await attempt(app, { "CF-Connecting-IP": "203.0.113.1" });
    const other = await attempt(app, { "CF-Connecting-IP": "203.0.113.2" });

    expect(blocked.status).toBe(429);
    expect(other.status).toBe(401);
  });

  it("RN-179: the same header IP shares one counter even if X-Forwarded-For changes", async () => {
    const app = await appWith({ trustProxy: "1", clientIpHeader: "cf-connecting-ip" });
    for (let i = 0; i < 10; i++) {
      await attempt(app, { "CF-Connecting-IP": "203.0.113.1", "X-Forwarded-For": `198.51.100.${String(i + 1)}` });
    }

    const blocked = await attempt(app, { "CF-Connecting-IP": "203.0.113.1", "X-Forwarded-For": "198.51.100.99" });

    expect(blocked.status).toBe(429);
  });

  it("RN-179: without CLIENT_IP_HEADER the header is ignored and all requests share one counter", async () => {
    const app = await appWith({});
    await failTenTimes(app, { "CF-Connecting-IP": "203.0.113.1" });

    const other = await attempt(app, { "CF-Connecting-IP": "203.0.113.2" });

    expect(other.status).toBe(429);
  });

  it("RN-179: a header value that is not an IP falls back to the request IP", async () => {
    const app = await appWith({ clientIpHeader: "cf-connecting-ip" });
    await failTenTimes(app, { "CF-Connecting-IP": "not-an-ip" });

    const sameFallback = await attempt(app, { "CF-Connecting-IP": "203.0.113.1, 203.0.113.2" });
    const validIp = await attempt(app, { "CF-Connecting-IP": "203.0.113.3" });

    expect(sameFallback.status).toBe(429);
    expect(validIp.status).toBe(401);
  });
});
