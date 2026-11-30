import { describe, expect, it } from "vitest";
import type { AdopterAdoptionsResponse, AdopterVisit } from "../../src/shared/api.js";
import { byUrgency, homeSummary } from "../../src/client/home-order.js";
import { processByPet } from "../../src/client/process-status.js";

type Adoption = AdopterAdoptionsResponse["adoptions"][number];

const NOW = new Date("2026-11-30T08:00:00Z");

function visit(petId: number, overrides: Partial<AdopterVisit>): AdopterVisit {
  return {
    id: petId * 10,
    status: "CONFIRMED",
    petId,
    petName: `Mascota ${String(petId)}`,
    photoUrl: null,
    shelterId: 5,
    shelterName: "Protectora Lagun",
    shelterLogoUrl: null,
    startsAt: "2026-12-05T09:00:00Z",
    endsAt: "2026-12-05T10:00:00Z",
    rejectionReason: null,
    cancelledBy: null,
    voidReason: null,
    canCancel: true,
    adoptionDeadline: null,
    respondBy: null,
    ...overrides,
  };
}

function adoption(petId: number, requestedAt: string): Adoption {
  return { id: petId * 100, status: "PENDING", petId, petName: `Mascota ${String(petId)}`, shelterName: "Protectora Lagun", shelterLogoUrl: null, requestedAt };
}

const done = (petId: number, deadline: string): AdopterVisit =>
  visit(petId, { status: "COMPLETED", startsAt: "2026-11-20T09:00:00Z", endsAt: "2026-11-20T10:00:00Z", adoptionDeadline: deadline, canCancel: false });

const ids = (visits: AdopterVisit[], adoptions: Adoption[] = []): number[] => byUrgency(processByPet(visits, adoptions, NOW)).map((p) => p.petId);

describe("T-47 home: the adopter's processes, most urgent first", () => {
  it("RN-116: the adoption whose deadline ends sooner comes first", () => {
    expect(ids([done(1, "2026-12-20T22:59:59Z"), done(2, "2026-12-03T22:59:59Z"), done(3, "2026-12-10T22:59:59Z")])).toEqual([2, 3, 1]);
  });

  it("among the confirmed visits and among the pending ones, the sooner first (each step in its own group)", () => {
    expect(
      ids([
        visit(1, { startsAt: "2026-12-09T09:00:00Z" }),
        visit(2, { startsAt: "2026-12-02T09:00:00Z" }),
        visit(3, { status: "PENDING", startsAt: "2026-12-07T09:00:00Z" }),
        visit(4, { status: "PENDING", startsAt: "2026-12-01T09:00:00Z" }),
      ]),
    ).toEqual([2, 1, 4, 3]);
  });

  it("the older adoption request comes first", () => {
    expect(ids([], [adoption(1, "2026-11-25T10:00:00Z"), adoption(2, "2026-11-18T10:00:00Z")])).toEqual([2, 1]);
  });

  it("RN-116: an adoption to request (it expires) comes before an approved one, even if that was requested earlier", () => {
    const approved: Adoption = { ...adoption(1, "2026-11-01T10:00:00Z"), status: "APPROVED" };
    const order = byUrgency(processByPet([done(2, "2026-12-20T22:59:59Z")], [approved], NOW));
    expect(order.map((p) => p.status.step)).toEqual(["CAN_ADOPT", "APPROVED"]);
  });

  it("a pending visit (the shelter has a deadline to answer) comes before an adoption request", () => {
    const order = byUrgency(processByPet([visit(2, { status: "PENDING", startsAt: "2026-12-20T09:00:00Z" })], [adoption(1, "2026-11-01T10:00:00Z")], NOW));
    expect(order.map((p) => p.status.step)).toEqual(["VISIT_PENDING", "REQUESTED"]);
  });

  it("does not drop or duplicate any process", () => {
    const visits = [done(1, "2026-12-20T22:59:59Z"), visit(2, {}), visit(3, { status: "PENDING" })];
    expect(ids(visits, [adoption(4, "2026-11-25T10:00:00Z")]).sort()).toEqual([1, 2, 3, 4]);
  });
});

describe("T-47 home: the one-line summary under the greeting", () => {
  it("counts what is the adopter's turn and the upcoming visits", () => {
    expect(homeSummary({ yourTurn: 1, upcoming: 1, waiting: 0 })).toBe("Tienes 1 cosa por hacer y 1 visita próxima.");
  });

  it("uses the plural and lists three parts with a comma", () => {
    expect(homeSummary({ yourTurn: 2, upcoming: 3, waiting: 2 })).toBe("Tienes 2 cosas por hacer, 3 visitas próximas y 2 solicitudes esperando a la protectora.");
  });

  it("leaves out the parts with nothing", () => {
    expect(homeSummary({ yourTurn: 0, upcoming: 0, waiting: 1 })).toBe("Tienes 1 solicitud esperando a la protectora.");
  });

  it("says nothing when nothing is under way (the empty state speaks instead)", () => {
    expect(homeSummary({ yourTurn: 0, upcoming: 0, waiting: 0 })).toBeNull();
  });
});
