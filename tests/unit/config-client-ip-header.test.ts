import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/server/config.js";

const minimalEnv = { DATABASE_URL: "postgres://postgres@localhost:5432/lagun" };

describe("T-67 config: CLIENT_IP_HEADER (RN-179 behind Cloudflare)", () => {
  it("RN-179: by default there is no client IP header", () => {
    expect(loadConfig(minimalEnv).clientIpHeader).toBeUndefined();
  });

  it("RN-179: an empty value counts as not set", () => {
    expect(loadConfig({ ...minimalEnv, CLIENT_IP_HEADER: "" }).clientIpHeader).toBeUndefined();
  });

  it("RN-179: reads the header name and normalises it to lower case", () => {
    expect(loadConfig({ ...minimalEnv, CLIENT_IP_HEADER: "CF-Connecting-IP" }).clientIpHeader).toBe(
      "cf-connecting-ip",
    );
  });

  it("RN-179: rejects a value that is not a valid HTTP header name", () => {
    for (const bad of [" ", "cf connecting ip", "cf-connecting-ip ", "a:b", "ñandú", "a,b"]) {
      expect(() => loadConfig({ ...minimalEnv, CLIENT_IP_HEADER: bad })).toThrow(/CLIENT_IP_HEADER/);
    }
  });
});
