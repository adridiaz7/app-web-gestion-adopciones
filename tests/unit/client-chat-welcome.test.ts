import { describe, expect, it } from "vitest";
import { chatWelcome } from "../../src/client/chat-welcome.js";

describe("CU-33: the welcome of an empty chat after requesting a visit (owner's decision of 08/12/2026)", () => {
  it("CU-23: names the pet and the visit's day and time, in Madrid", () => {
    const welcome = chatWelcome({ petName: "Pistacho", startsAt: "2026-12-10T09:00:00.000Z", endsAt: "2026-12-10T10:00:00.000Z" });

    expect(welcome.title).toBe("Has solicitado una visita para Pistacho");
    expect(welcome.text).toContain("Jueves, 10 de diciembre, de 10:00 a 11:00.");
  });

  it("CU-33: invites the adopter to write to the shelter", () => {
    const welcome = chatWelcome({ petName: "Luna", startsAt: "2026-07-01T08:30:00.000Z", endsAt: "2026-07-01T09:30:00.000Z" });

    expect(welcome.text).toContain("Miércoles, 1 de julio, de 10:30 a 11:30.");
    expect(welcome.text).toMatch(/escribir aquí a la protectora/);
  });
});
