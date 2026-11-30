import { describe, expect, it } from "vitest";
import { notificationWhen } from "../../src/client/notification-when.js";

const at = (iso: string): number => new Date(iso).getTime();

describe("T-47 client: when a notification arrived (CU-34), in Madrid time", () => {
  it("CU-34: a notification from today shows 'Hoy' and the Madrid time", () => {
    expect(notificationWhen("2026-11-30T09:22:00.000Z", at("2026-11-30T15:00:00.000Z"))).toBe("Hoy, 10:22");
  });

  it("CU-34: a notification from yesterday shows 'Ayer'", () => {
    expect(notificationWhen("2026-11-29T09:22:00.000Z", at("2026-11-30T15:00:00.000Z"))).toBe("Ayer, 10:22");
  });

  it("CU-34: an older notification shows the day and the month", () => {
    expect(notificationWhen("2026-11-28T09:22:00.000Z", at("2026-11-30T15:00:00.000Z"))).toBe("28 nov, 10:22");
  });

  it("CU-34: the day changes at Madrid midnight, not at UTC midnight", () => {
    // 23:30 UTC on the 29th is already 00:30 on the 30th in Madrid.
    expect(notificationWhen("2026-11-29T23:30:00.000Z", at("2026-11-30T08:00:00.000Z"))).toBe("Hoy, 00:30");
    // 22:59 UTC on the 29th is still 23:59 on the 29th in Madrid.
    expect(notificationWhen("2026-11-29T22:59:00.000Z", at("2026-11-29T23:05:00.000Z"))).toBe("Ayer, 23:59");
  });

  it("CU-34: 'Ayer' is the previous calendar day even after a 23-hour day (DST change)", () => {
    // 29 March 2026 has 23 hours in Madrid; at 00:30 on the 30th, 23:30 on the 28th is two days ago.
    expect(notificationWhen("2026-03-28T22:30:00.000Z", at("2026-03-29T22:30:00.000Z"))).toBe("28 mar, 23:30");
    expect(notificationWhen("2026-03-29T10:00:00.000Z", at("2026-03-29T22:30:00.000Z"))).toBe("Ayer, 12:00");
  });
});
