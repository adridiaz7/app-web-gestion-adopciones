import { describe, expect, it } from "vitest";
import type { AdopterAdoptionsResponse, AdopterVisit } from "../../src/shared/api.js";
import { keepAfterEligibility, processByPet, processStatus, type ProcessPet } from "../../src/client/process-status.js";

type Adoption = AdopterAdoptionsResponse["adoptions"][number];

// Winter instants: Madrid is UTC+1, so 09:00Z is 10:00 in Madrid.
const NOW = new Date("2026-11-30T08:00:00Z");
const luna: ProcessPet = { id: 1, name: "Luna", sex: "FEMALE", status: "AVAILABLE" };
const toby: ProcessPet = { id: 1, name: "Toby", sex: "MALE", status: "AVAILABLE" };

function visit(overrides: Partial<AdopterVisit>): AdopterVisit {
  return {
    id: 10,
    status: "CONFIRMED",
    petId: 1,
    petName: "Luna",
    photoUrl: null,
    shelterId: 5,
    shelterName: "Protectora Lagun",
    shelterLogoUrl: null,
    startsAt: "2026-11-30T09:00:00Z",
    endsAt: "2026-11-30T10:00:00Z",
    rejectionReason: null,
    cancelledBy: null,
    voidReason: null,
    canCancel: true,
    adoptionDeadline: null,
    respondBy: null,
    ...overrides,
  };
}

function adoption(status: string, overrides: Partial<Adoption> = {}): Adoption {
  return { id: 20, status, petId: 1, petName: "Luna", shelterName: "Protectora Lagun", shelterLogoUrl: null, requestedAt: "2026-11-20T11:00:00Z", ...overrides };
}

const completed = (deadline: string) =>
  visit({ status: "COMPLETED", startsAt: "2026-11-10T09:00:00Z", endsAt: "2026-11-10T10:00:00Z", adoptionDeadline: deadline, canCancel: false });

describe("T-47 process status: where the adopter is with a pet", () => {
  it("RN-113: with nothing under way, invites to meet the pet in a visit first", () => {
    const status = processStatus({ pet: luna, visits: [], adoptions: [], now: NOW });
    expect(status).toMatchObject({ step: "NOT_STARTED", badge: null, action: "REQUEST_VISIT" });
    expect(status?.text).toBe("Para adoptar a Luna, primero conócela en una visita.");
    expect(processStatus({ pet: toby, visits: [], adoptions: [], now: NOW })?.text).toBe("Para adoptar a Toby, primero conócele en una visita.");
  });

  it("RN-94: a pending visit says when it is and until when the shelter has to confirm it", () => {
    const status = processStatus({
      pet: luna,
      visits: [visit({ status: "PENDING", startsAt: "2026-12-03T09:00:00Z", endsAt: "2026-12-03T10:00:00Z", respondBy: "2026-12-01T09:00:00Z" })],
      adoptions: [],
      now: NOW,
    });
    expect(status).toMatchObject({ step: "VISIT_PENDING", tone: "neutral", badge: "Pendiente", action: "MY_VISITS", mini: "Por confirmar · jue 3" });
    expect(status?.text).toBe(
      "Pediste visita para el jueves 3 de diciembre, 10:00–11:00. Falta que la protectora la confirme (antes del martes 1 de diciembre a las 10:00).",
    );
  });

  it("CU-21: a confirmed visit gives its day and slot", () => {
    const status = processStatus({ pet: luna, visits: [visit({})], adoptions: [], now: NOW });
    expect(status).toMatchObject({ step: "VISIT_CONFIRMED", tone: "sky", badge: "Confirmada", mini: "Visita el lun 30 · 10:00", action: "MY_VISITS" });
    expect(status?.text).toBe("Tu visita: lunes 30 de noviembre, 10:00–11:00.");
  });

  it("RN-116: after a completed visit within its validity, requesting the adoption is the action, with its deadline", () => {
    const status = processStatus({ pet: luna, visits: [completed("2026-12-10T09:00:00Z")], adoptions: [], now: NOW });
    expect(status).toMatchObject({ step: "CAN_ADOPT", tone: "success", badge: "Realizada", action: "REQUEST_ADOPTION", mini: "Ya puedes pedir su adopción" });
    expect(status?.text).toBe("Visitaste a Luna el 10 de noviembre. Puedes pedir su adopción hasta el 10 de diciembre.");
  });

  it("RN-116: a completed visit past its validity asks for another visit", () => {
    const status = processStatus({ pet: luna, visits: [completed("2026-11-29T09:00:00Z")], adoptions: [], now: NOW });
    expect(status).toMatchObject({ step: "VISIT_EXPIRED", tone: "warning", badge: "Fuera de plazo", action: "REQUEST_VISIT", mini: "Pide otra visita" });
    expect(status?.text).toBe("Tu visita del 10 de noviembre ya no vale para pedir la adopción: su plazo terminó el 29 de noviembre. Pide otra visita.");
  });

  it("RN-119: a pending adoption request outranks the visit that allowed it", () => {
    const status = processStatus({ pet: luna, visits: [completed("2026-12-10T09:00:00Z")], adoptions: [adoption("PENDING")], now: NOW });
    expect(status).toMatchObject({ step: "REQUESTED", tone: "neutral", badge: "Solicitud pendiente", mini: "Solicitud enviada", action: "MY_VISITS" });
    expect(status?.text).toBe("Enviaste la solicitud el 20 de noviembre. La protectora está revisando a los candidatos.");
  });

  it("RN-124: an approved adoption reserves the pet for the adopter and points to the chat", () => {
    const status = processStatus({ pet: { ...toby, status: "RESERVED" }, visits: [], adoptions: [adoption("APPROVED")], now: NOW });
    expect(status).toMatchObject({ step: "APPROVED", tone: "sky", badge: "Aprobada", mini: "Reservado para ti", action: "CHAT" });
    expect(status?.text).toBe("La protectora te ha elegido: Toby queda reservado para ti. Podéis acordar los detalles de la adopción por el chat.");
  });

  it("RN-126: a completed adoption says the pet lives with the adopter", () => {
    const status = processStatus({ pet: { ...luna, status: "ADOPTED" }, visits: [], adoptions: [adoption("COMPLETED")], now: NOW });
    expect(status).toMatchObject({ step: "ADOPTED_BY_YOU", tone: "success", badge: "Completada", mini: "Adoptada por ti", action: null });
    expect(status?.text).toBe("Luna ya vive contigo.");
  });

  it("RN-124: a pet reserved or adopted by another family has no action", () => {
    const reserved = processStatus({ pet: { ...luna, status: "RESERVED" }, visits: [completed("2026-12-10T09:00:00Z")], adoptions: [], now: NOW });
    expect(reserved).toMatchObject({ step: "RESERVED_OTHER", tone: "apricot", badge: "Reservada", action: null });
    expect(reserved?.text).toBe("Luna está reservada para otra familia.");
    const adopted = processStatus({ pet: { ...toby, status: "ADOPTED" }, visits: [], adoptions: [], now: NOW });
    expect(adopted).toMatchObject({ step: "ADOPTED_OTHER", badge: "Adoptada", action: null });
    expect(adopted?.text).toBe("Toby ya ha encontrado hogar.");
  });

  it("RN-118: a restriction from the server replaces the invitation to visit or adopt", () => {
    const status = processStatus({ pet: luna, visits: [completed("2026-12-10T09:00:00Z")], adoptions: [], restriction: "La protectora ha restringido tu acceso.", now: NOW });
    expect(status).toMatchObject({ step: "RESTRICTED", tone: "error", badge: null, action: null, text: "La protectora ha restringido tu acceso." });
  });

  it("CU-21: only this pet's visits and requests count, and closed ones are ignored", () => {
    const status = processStatus({
      pet: luna,
      visits: [visit({ petId: 2 }), visit({ status: "CANCELLED" }), visit({ status: "REJECTED" })],
      adoptions: [adoption("PENDING", { petId: 2 }), adoption("REJECTED")],
      now: NOW,
    });
    expect(status?.step).toBe("NOT_STARTED");
  });

  it("T-47: without the pet's sex, the texts avoid gendered words", () => {
    const status = processStatus({ pet: { ...luna, sex: null }, visits: [], adoptions: [adoption("APPROVED")], now: NOW });
    expect(status?.text).toBe("La protectora te ha elegido para adoptar a Luna. Podéis acordar los detalles de la adopción por el chat.");
    expect(status?.mini).toBe("Te ha elegido la protectora");
  });

  it("CU-41: an unlisted pet shows no process", () => {
    expect(processStatus({ pet: { ...luna, status: "UNLISTED" }, visits: [], adoptions: [], now: NOW })).toBeNull();
  });
});

describe("T-47 process by pet (home)", () => {
  it("CU-21: gives one status per pet with something under way, with its name and photo", () => {
    const list = processByPet(
      [
        visit({ id: 1, petId: 1, petName: "Luna", photoUrl: "/luna.jpg" }),
        visit({ id: 2, petId: 2, petName: "Toby", status: "PENDING", startsAt: "2026-12-03T09:00:00Z", endsAt: "2026-12-03T10:00:00Z" }),
        visit({ id: 3, petId: 3, petName: "Kira", status: "CANCELLED" }),
      ],
      [adoption("PENDING", { petId: 4, petName: "Nala" })],
      NOW,
    );
    expect(list.map((item) => [item.petId, item.petName, item.photoUrl, item.status.step])).toEqual([
      [1, "Luna", "/luna.jpg", "VISIT_CONFIRMED"],
      [2, "Toby", null, "VISIT_PENDING"],
      [3, "Kira", null, "NOT_STARTED"],
      [4, "Nala", null, "REQUESTED"],
    ]);
  });
});

describe("T-47 process status: edge cases", () => {
  it("RN-116: a deadline exactly now still allows requesting the adoption", () => {
    const status = processStatus({ pet: luna, visits: [completed(NOW.toISOString())], adoptions: [], now: NOW });
    expect(status?.step).toBe("CAN_ADOPT");
  });

  it("RN-94: a pending visit without a deadline leaves the parenthesis out", () => {
    const status = processStatus({ pet: luna, visits: [visit({ status: "PENDING", respondBy: null })], adoptions: [], now: NOW });
    expect(status?.text).toBe("Pediste visita para el lunes 30 de noviembre, 10:00–11:00. Falta que la protectora la confirme.");
  });
});

describe("T-47 keepAfterEligibility: the server confirms the steps the lists cannot know", () => {
  const ok = { canRequest: true, reason: null, message: null };
  const no = (reason: "NOT_AVAILABLE" | "NO_SHOW" | "BLOCKED" | "VISIT_EXPIRED") => ({ canRequest: false, reason, message: "x" });

  it("RN-113, RN-124: requesting the adoption is offered only while the server allows it", () => {
    expect(keepAfterEligibility("CAN_ADOPT", ok)).toBe(true);
    expect(keepAfterEligibility("CAN_ADOPT", no("NOT_AVAILABLE"))).toBe(false);
    expect(keepAfterEligibility("CAN_ADOPT", no("NO_SHOW"))).toBe(false);
    // Without an answer, the server checks on submit.
    expect(keepAfterEligibility("CAN_ADOPT", null)).toBe(true);
  });

  it("RN-116, RN-89: another visit is suggested only when the only obstacle is the expired visit", () => {
    expect(keepAfterEligibility("VISIT_EXPIRED", no("VISIT_EXPIRED"))).toBe(true);
    expect(keepAfterEligibility("VISIT_EXPIRED", no("NOT_AVAILABLE"))).toBe(false);
    expect(keepAfterEligibility("VISIT_EXPIRED", no("NO_SHOW"))).toBe(false);
    expect(keepAfterEligibility("VISIT_EXPIRED", null)).toBe(false);
  });

  it("CU-21: the other steps do not depend on the check", () => {
    expect(keepAfterEligibility("VISIT_CONFIRMED", null)).toBe(true);
    expect(keepAfterEligibility("REQUESTED", no("NOT_AVAILABLE"))).toBe(true);
  });
});
