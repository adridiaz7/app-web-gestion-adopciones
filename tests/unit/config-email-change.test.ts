import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/server/config.js";

const minimalEnv = { DATABASE_URL: "postgres://postgres@localhost:5432/lagun" };

describe("T-65 config: wait between email change links", () => {
  it("RN-216: waits 5 minutes by default and can be overridden", () => {
    expect(loadConfig(minimalEnv).emailChangeResendWaitMinutes).toBe(5);
    expect(loadConfig({ ...minimalEnv, EMAIL_CHANGE_RESEND_WAIT_MINUTES: "10" }).emailChangeResendWaitMinutes).toBe(10);
  });

  it("RN-216: rejects a value that is not a positive integer", () => {
    expect(() => loadConfig({ ...minimalEnv, EMAIL_CHANGE_RESEND_WAIT_MINUTES: "0" })).toThrow(/EMAIL_CHANGE_RESEND_WAIT_MINUTES/);
  });
});
