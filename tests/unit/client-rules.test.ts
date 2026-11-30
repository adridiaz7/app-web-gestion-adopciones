import { afterEach, describe, expect, it, vi } from "vitest";
import { getRules } from "../../src/client/api/rules.js";

describe("T-61 client API: getRules", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("T-61: reads the public deadlines from GET /api/rules", async () => {
    const body = {
      emailVerificationValidityHours: 24,
      passwordResetValidityMinutes: 30,
      verificationResendWaitMinutes: 5,
      visitMinNoticeHours: 48,
      visitResponseDeadlineHours: 24,
    };
    const fetchMock = vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } })),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await getRules();

    expect(result).toEqual(body);
    expect(fetchMock).toHaveBeenCalledWith("/api/rules", {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
    });
  });
});
