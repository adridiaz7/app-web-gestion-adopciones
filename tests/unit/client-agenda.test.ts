import { describe, expect, it } from "vitest";
import type { AdopterVisit } from "../../src/shared/api.js";
import { adopterAgenda, agendaDays, onlyVisitsAhead, upToDate } from "../../src/client/agenda.js";
import { processByPet } from "../../src/client/process-status.js";

// Winter: Madrid is UTC+1, so 09:00Z is 10:00 in Madrid.
const NOW = new Date("2026-11-30T08:00:00Z");

function visit(petId: number, petName: string, overrides: Partial<AdopterVisit>): AdopterVisit {
  return {
    id: petId * 10,
    status: "CONFIRMED",
    petId,
    petName,
    photoUrl: null,
    shelterId: 5,
    shelterName: "Nakama",
    shelterLogoUrl: null,
    startsAt: "2026-12-02T09:00:00Z",
    endsAt: "2026-12-02T10:00:00Z",
    rejectionReason: null,
    cancelledBy: null,
    voidReason: null,
    canCancel: true,
    adoptionDeadline: null,
    respondBy: null,
    ...overrides,
  };
}

const done = (petId: number, petName: string): AdopterVisit =>
  visit(petId, petName, { status: "COMPLETED", startsAt: "2026-11-24T09:00:00Z", endsAt: "2026-11-24T10:00:00Z", adoptionDeadline: "2026-12-24T22:59:59Z", canCancel: false });

describe("T-47 homes as an agenda (option B, 1/12/2026): the days", () => {
  it("groups the entries by their day in Madrid, soonest first, and names each day", () => {
    const days = agendaDays([
      { at: "2026-12-04T17:00:00Z", name: "b" },
      { at: "2026-12-02T09:00:00Z", name: "a" },
      { at: "2026-12-02T11:30:00Z", name: "c" },
    ]);
    expect(days.map((d) => [d.date, d.weekday, d.day, d.month, d.entries.map((e) => e.name)])).toEqual([
      ["2026-12-02", "mié", "2", "dic", ["a", "c"]],
      ["2026-12-04", "vie", "4", "dic", ["b"]],
    ]);
  });

  it("puts an instant late at night in its Madrid day, not the UTC one", () => {
    // 23:30Z on 2 December is already 00:30 on 3 December in Madrid.
    const [day] = agendaDays([{ at: "2026-12-02T23:30:00Z" }]);
    expect(day?.date).toBe("2026-12-03");
  });

  it("has no days without entries", () => {
    expect(agendaDays([])).toEqual([]);
  });
});

describe("T-47 adopter home as an agenda (option B, 1/12/2026): what goes in the agenda", () => {
  it("RN-116: holds the confirmed visits and the last day to request an adoption, by date", () => {
    const items = processByPet([visit(8, "Diana", {}), done(5, "Pistacho")], [], NOW);
    expect(adopterAgenda(items).map((e) => [e.kind, e.petName, e.at])).toEqual([
      ["visit", "Diana", "2026-12-02T09:00:00Z"],
      ["deadline", "Pistacho", "2026-12-24T22:59:59Z"],
    ]);
  });

  it("leaves out what has no date of its own (a pending visit waits for the shelter)", () => {
    const items = processByPet([visit(8, "Diana", { status: "PENDING", respondBy: "2026-12-01T09:00:00Z" })], [], NOW);
    expect(adopterAgenda(items)).toEqual([]);
  });

  it("says when a visit ends, so the agenda can show 10:00–11:00", () => {
    const [entry] = adopterAgenda(processByPet([visit(8, "Diana", {})], [], NOW));
    expect(entry?.endsAt).toBe("2026-12-02T10:00:00Z");
  });
});

describe("T-47 adopter home as an agenda (option B, 1/12/2026): only visits ahead", () => {
  it("is true when the only thing under way is a confirmed visit (the agenda holds it)", () => {
    expect(onlyVisitsAhead(processByPet([visit(8, "Diana", {})], [], NOW))).toBe(true);
  });

  it("is false with a rejected visit: the agenda is empty, so the home must not point to it", () => {
    expect(onlyVisitsAhead(processByPet([visit(8, "Diana", { status: "REJECTED", canCancel: false })], [], NOW))).toBe(false);
  });

  it("is false with nothing at all", () => {
    expect(onlyVisitsAhead([])).toBe(false);
  });
});

describe("T-47 shelter home as an agenda (option B, 1/12/2026): what is up to date", () => {
  it("names the pending kinds with nothing in them, in the inbox's fixed order", () => {
    expect(upToDate({ respond: 0, decide: 1, mark: 0 })).toEqual(["Visitas por responder", "Ausencias por marcar"]);
  });

  it("is empty when every kind has something", () => {
    expect(upToDate({ respond: 2, decide: 1, mark: 1 })).toEqual([]);
  });
});
