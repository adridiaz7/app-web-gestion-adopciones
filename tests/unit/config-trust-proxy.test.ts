import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/server/config.js";

const minimalEnv = { DATABASE_URL: "postgres://postgres@localhost:5432/lagun" };

describe("T-66 config: TRUST_PROXY (RN-179 behind a reverse proxy)", () => {
  it("RN-179: defaults to 0 hops (no trusted proxy)", () => {
    expect(loadConfig(minimalEnv).trustProxy).toBe(0);
  });

  it("RN-179: reads the number of trusted proxy hops", () => {
    expect(loadConfig({ ...minimalEnv, TRUST_PROXY: "1" }).trustProxy).toBe(1);
  });

  it("RN-179: rejects a negative or non-integer value", () => {
    expect(() => loadConfig({ ...minimalEnv, TRUST_PROXY: "-1" })).toThrow(/TRUST_PROXY/);
    expect(() => loadConfig({ ...minimalEnv, TRUST_PROXY: "1.5" })).toThrow(/TRUST_PROXY/);
    expect(() => loadConfig({ ...minimalEnv, TRUST_PROXY: "yes" })).toThrow(/TRUST_PROXY/);
  });
});
