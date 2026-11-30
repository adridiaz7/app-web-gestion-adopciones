import { describe, expect, it } from "vitest";
import { inboxTiles, sectionOrder, type InboxData } from "../../src/client/inbox-summary.js";

// Winter: Madrid is UTC+1, so 09:00Z is 10:00 in Madrid.
const NOW = new Date("2026-11-30T09:00:00Z");
const hoursFromNow = (h: number): string => new Date(NOW.getTime() + h * 3_600_000).toISOString();

const empty: InboxData = { pending: [], decide: [], attendance: [], upcoming: [] };

describe("T-47 shelter inbox: the four counters at the top (critique of 30/11/2026, option A)", () => {
  it("always shows the four counters, in a fixed order", () => {
    expect(inboxTiles(empty, NOW).map((t) => t.key)).toEqual(["respond", "decide", "mark", "upcoming"]);
  });

  it("a counter at zero says the shelter is up to date", () => {
    expect(inboxTiles(empty, NOW)[0]).toEqual({ key: "respond", count: 0, label: "visitas por responder", hint: "Al día", urgent: false });
  });

  it("no upcoming visits is not 'up to date': it says there are none", () => {
    expect(inboxTiles(empty, NOW)[3]).toMatchObject({ key: "upcoming", count: 0, hint: "Sin visitas confirmadas" });
  });

  it("RN-94: names how soon the first answer is due, and marks it urgent under 6 h", () => {
    const tile = inboxTiles({ ...empty, pending: [{ respondBy: hoursFromNow(30) }, { respondBy: hoursFromNow(5.5) }] }, NOW)[0];
    expect(tile).toEqual({ key: "respond", count: 2, label: "visitas por responder", hint: "La primera vence en 5 h", urgent: true });
  });

  it("RN-94: with more time, the deadline is not urgent and long ones go in days", () => {
    expect(inboxTiles({ ...empty, pending: [{ respondBy: hoursFromNow(20) }] }, NOW)[0]).toMatchObject({ label: "visita por responder", hint: "La primera vence en 20 h", urgent: false });
    expect(inboxTiles({ ...empty, pending: [{ respondBy: hoursFromNow(72) }] }, NOW)[0]?.hint).toBe("La primera vence en 3 días");
    expect(inboxTiles({ ...empty, pending: [{ respondBy: hoursFromNow(0.5) }] }, NOW)[0]?.hint).toBe("La primera vence en menos de 1 h");
  });

  it("says how long the oldest adoption request has been waiting", () => {
    const decide = (iso: string) => inboxTiles({ ...empty, decide: [{ oldestRequestAt: iso }] }, NOW)[1];
    expect(decide(hoursFromNow(-2))).toMatchObject({ count: 1, label: "adopción por decidir", hint: "La más antigua es de hoy" });
    expect(decide(hoursFromNow(-26))?.hint).toBe("La más antigua es de ayer");
    expect(decide(hoursFromNow(-24 * 5))?.hint).toBe("La más antigua, hace 5 días");
  });

  it("RN-105: says until when the absences can be marked", () => {
    const tile = inboxTiles({ ...empty, attendance: [{ markBy: "2026-12-03T22:59:00Z" }, { markBy: "2026-12-02T22:59:00Z" }] }, NOW)[2];
    expect(tile).toMatchObject({ count: 2, label: "ausencias por marcar", hint: "Hasta el mié 2 dic" });
  });

  it("names the next visit", () => {
    const tile = inboxTiles({ ...empty, upcoming: [{ startsAt: "2026-12-02T09:00:00Z" }, { startsAt: "2026-12-05T09:00:00Z" }] }, NOW)[3];
    expect(tile).toMatchObject({ count: 2, label: "visitas próximas", hint: "La próxima: mié 2 dic, 10:00" });
  });
});

describe("T-47 shelter inbox: the sections, most urgent first", () => {
  it("leaves out the sections with nothing", () => {
    expect(sectionOrder({ ...empty, decide: [{ oldestRequestAt: hoursFromNow(-2) }] })).toEqual(["decide"]);
  });

  it("puts first the deadline that ends sooner (answering or marking), then deciding, then the upcoming visits", () => {
    const data: InboxData = {
      pending: [{ respondBy: hoursFromNow(40) }],
      decide: [{ oldestRequestAt: hoursFromNow(-50) }],
      attendance: [{ markBy: hoursFromNow(10) }],
      upcoming: [{ startsAt: hoursFromNow(3) }],
    };
    expect(sectionOrder(data)).toEqual(["mark", "respond", "decide", "upcoming"]);
  });
});
