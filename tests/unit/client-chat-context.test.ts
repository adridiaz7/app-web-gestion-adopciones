import { describe, expect, it } from "vitest";
import { chatContextLine } from "../../src/client/chat-welcome.js";

describe("CU-33: the chat's context strip (owner's decision of 09/12/2026)", () => {
  it("CU-33: names the pet of the latest visit and its short day and time, in Madrid", () => {
    expect(chatContextLine({ petName: "Paprika", startsAt: "2026-12-13T09:00:00.000Z", endsAt: "2026-12-13T10:00:00.000Z" })).toEqual({
      title: "Visita para Paprika",
      when: "dom, 13 dic · 10:00",
    });
  });

  it("CU-33: uses the summer time of Madrid too", () => {
    expect(chatContextLine({ petName: "Luna", startsAt: "2026-07-01T08:30:00.000Z", endsAt: "2026-07-01T09:30:00.000Z" }).when).toBe("mié, 1 jul · 10:30");
  });
});
