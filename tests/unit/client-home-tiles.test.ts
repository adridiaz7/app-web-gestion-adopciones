import { describe, expect, it } from "vitest";
import type { AdopterAdoptionsResponse, AdopterVisit } from "../../src/shared/api.js";
import { homeTiles } from "../../src/client/home-tiles.js";
import { processByPet } from "../../src/client/process-status.js";

type Adoption = AdopterAdoptionsResponse["adoptions"][number];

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

const items = (visits: AdopterVisit[], adoptions: Adoption[] = []) => processByPet(visits, adoptions, NOW);

describe("T-47 adopter home: the glance board (option A, 30/11/2026)", () => {
  it("counts what is the adopter's turn, the upcoming visits, the unread messages and the favourites", () => {
    const tiles = homeTiles({ items: items([done(5, "Pistacho"), visit(8, "Diana", {})]), unread: [], favorites: 6 });
    expect(tiles.map((t) => [t.key, t.count, t.label, t.hint])).toEqual([
      ["todo", 1, "cosa por hacer", "Pedir la adopción de Pistacho"],
      ["visits", 1, "visita próxima", "mié 2 dic, 10:00 · Diana"],
      ["favorites", 6, "favoritas", "Ver tus favoritas"],
      ["messages", 0, "mensajes sin leer", "Al día"],
    ]);
  });

  it("the counters with nothing go last, so the ones with something stay together", () => {
    const tiles = homeTiles({ items: [], unread: [{ shelterName: "Nakama", unread: 2 }], favorites: 0 });
    expect(tiles.map((t) => [t.key, t.done])).toEqual([
      ["messages", false],
      ["todo", true],
      ["visits", true],
      ["favorites", true],
    ]);
  });

  it("names who wrote: one shelter by name, several by number", () => {
    expect(homeTiles({ items: [], unread: [{ shelterName: "Nakama", unread: 1 }], favorites: 0 })[0]).toMatchObject({ count: 1, label: "mensaje sin leer", hint: "De Nakama" });
    const two = homeTiles({ items: [], unread: [{ shelterName: "Nakama", unread: 1 }, { shelterName: "Can Solo", unread: 3 }, { shelterName: "Parque Amigazo", unread: 0 }], favorites: 0 });
    expect(two[0]).toMatchObject({ count: 4, hint: "De 2 protectoras" });
  });

  it("an approved adoption asks to agree the handover; with several things, the first and how many more", () => {
    const approved: Adoption = { id: 1, status: "APPROVED", petId: 3, petName: "Shiro", shelterName: "Can Solo", shelterLogoUrl: null, requestedAt: "2026-11-20T10:00:00Z" };
    const tiles = homeTiles({ items: items([done(5, "Pistacho")], [approved]), unread: [], favorites: 0 });
    expect(tiles[0]).toMatchObject({ key: "todo", count: 2, label: "cosas por hacer", hint: "Pedir la adopción de Pistacho y 1 más" });
    expect(homeTiles({ items: items([], [approved]), unread: [], favorites: 0 })[0]?.hint).toBe("Acordar la entrega de Shiro");
  });

  it("with nothing at all, every counter says so in its own words", () => {
    expect(homeTiles({ items: [], unread: [], favorites: 0 }).map((t) => t.hint)).toEqual(["Al día", "Sin visitas programadas", "Al día", "Aún no tienes ninguna"]);
  });
});
