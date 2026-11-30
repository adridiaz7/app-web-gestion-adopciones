import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { getConfig } from "../../src/server/config.js";

describe("T-61 GET /api/rules", () => {
  it("T-61: RN-87, RN-94, RN-177, RN-178, RN-180: returns the deadlines the interface shows, from the configuration, without a session", async () => {
    const res = await request(createApp()).get("/api/rules");

    const rules = getConfig().rules;
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toEqual({
      emailVerificationValidityHours: rules.emailVerificationValidityHours,
      passwordResetValidityMinutes: rules.passwordResetValidityMinutes,
      verificationResendWaitMinutes: rules.verificationResendWaitMinutes,
      visitMinNoticeHours: rules.visitMinNoticeHours,
      visitResponseDeadlineHours: rules.visitResponseDeadlineHours,
    });
  });

  it("T-61: exposes no other configuration value", async () => {
    const res = await request(createApp()).get("/api/rules");

    expect(Object.keys(res.body as object).sort()).toEqual([
      "emailVerificationValidityHours",
      "passwordResetValidityMinutes",
      "verificationResendWaitMinutes",
      "visitMinNoticeHours",
      "visitResponseDeadlineHours",
    ]);
    expect(JSON.stringify(res.body)).not.toMatch(/database|postgres|uploads|loginMaxAttempts|session/i);
  });
});
