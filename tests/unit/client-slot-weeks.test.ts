import { describe, expect, it } from "vitest";
import type { AvailableSlot } from "../../src/shared/api.js";
import { slotWeeks, weekLabel } from "../../src/client/slot-weeks.js";

// Winter: Madrid is UTC+1, so 09:00Z is 10:00 in Madrid.
const slot = (id: number, startsAt: string, freePlaces = 2): AvailableSlot => ({ id, startsAt, endsAt: startsAt.replace("T09", "T10"), freePlaces });

describe("T-47 visit dialog: the slots by week (mockup app-adoptante/05, 30/11/2026)", () => {
  it("RN-194: groups the available slots into Monday-to-Sunday weeks, with every day of the week", () => {
    const weeks = slotWeeks([slot(1, "2026-12-02T09:00:00Z"), slot(2, "2026-12-04T09:00:00Z")]);
    expect(weeks).toHaveLength(1);
    expect(weeks[0]?.days.map((d) => d.date)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(weeks[0]?.days.map((d) => d.slots.length)).toEqual([0, 0, 1, 0, 1, 0, 0]);
  });

  it("counts the slots of a day and keeps them in time order", () => {
    const weeks = slotWeeks([slot(2, "2026-12-02T15:00:00Z"), slot(1, "2026-12-02T09:00:00Z")]);
    expect(weeks[0]?.days[2]?.slots.map((s) => s.id)).toEqual([1, 2]);
  });

  it("covers every week from the first slot to the last, including weeks with none", () => {
    const weeks = slotWeeks([slot(1, "2026-12-02T09:00:00Z"), slot(2, "2026-12-17T09:00:00Z")]);
    expect(weeks.map((w) => w.days[0]?.date)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14"]);
  });

  it("uses the Madrid day: 23:30 UTC on a winter night is already the next day", () => {
    const weeks = slotWeeks([slot(1, "2026-12-06T23:30:00Z")]);
    expect(weeks[0]?.days[0]?.date).toBe("2026-12-07");
    expect(weeks[0]?.days[0]?.slots).toHaveLength(1);
  });

  it("with no slots there are no weeks", () => {
    expect(slotWeeks([])).toEqual([]);
  });

  it("names the week, with the month once or twice", () => {
    expect(weekLabel("2026-12-07")).toBe("Semana del 7 al 13 de diciembre");
    expect(weekLabel("2026-11-30")).toBe("Semana del 30 de noviembre al 6 de diciembre");
  });
});
