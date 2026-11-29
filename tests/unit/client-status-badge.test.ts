import { describe, expect, it } from "vitest";
import { statusTone } from "../../src/client/status-tone.js";

describe("T-47: one status → colour family map for every badge (pulido-t47.md, insignias)", () => {
  it("T-47: confirmed and approved are sky; completed is success", () => {
    expect(statusTone("visit", "CONFIRMED")).toBe("sky");
    expect(statusTone("adoption", "APPROVED")).toBe("sky");
    expect(statusTone("visit", "COMPLETED")).toBe("success");
    expect(statusTone("adoption", "COMPLETED")).toBe("success");
  });

  it("T-47: rejected and no-show are error; expired is warning", () => {
    expect(statusTone("visit", "REJECTED")).toBe("error");
    expect(statusTone("adoption", "REJECTED")).toBe("error");
    expect(statusTone("visit", "NO_SHOW")).toBe("error");
    expect(statusTone("visit", "EXPIRED")).toBe("warning");
  });

  it("T-47: cancelled, voided, not selected and returned are muted; pending is neutral", () => {
    for (const status of ["CANCELLED", "VOIDED"]) {
      expect(statusTone("visit", status)).toBe("muted");
      expect(statusTone("adoption", status)).toBe("muted");
    }
    expect(statusTone("adoption", "NOT_SELECTED")).toBe("muted");
    expect(statusTone("adoption", "RETURNED")).toBe("muted");
    expect(statusTone("visit", "PENDING")).toBe("neutral");
    expect(statusTone("adoption", "PENDING")).toBe("neutral");
  });

  it("T-47: a pet is sky when available, apricot when reserved or adopted, muted when unlisted", () => {
    expect(statusTone("pet", "AVAILABLE")).toBe("sky");
    expect(statusTone("pet", "RESERVED")).toBe("apricot");
    expect(statusTone("pet", "ADOPTED")).toBe("apricot");
    expect(statusTone("pet", "UNLISTED")).toBe("muted");
  });

  it("T-47: an unknown status falls back to neutral", () => {
    expect(statusTone("visit", "SOMETHING_NEW")).toBe("neutral");
  });
});
