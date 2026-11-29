import { describe, expect, it } from "vitest";
import { navFor } from "../../src/client/components/nav.js";
import { pendingRequestsLabel, pendingValidationText } from "../../src/client/shelter-status.js";

describe("T-58 shelter's sidebar", () => {
  it("CU-22: for the shelter, Inicio leads to the inbox and there is no duplicate entry", () => {
    const nav = navFor("SHELTER");

    expect(nav[0]).toEqual({ href: "/protectora/solicitudes", label: "Inicio" });
    expect(nav.filter((item) => item.href === "/protectora/solicitudes")).toHaveLength(1);
    expect(nav.map((item) => item.label)).not.toContain("Solicitudes");
  });

  it("CU-22: the other roles keep /inicio as their start page", () => {
    expect(navFor("ADOPTER")[0]).toEqual({ href: "/inicio", label: "Inicio" });
    expect(navFor("ADMIN")[0]).toEqual({ href: "/inicio", label: "Inicio" });
  });
});

describe("T-58 RN-22 pendingValidationText", () => {
  it("RN-22: a shelter not validated yet is told its pets are not visible", () => {
    const text = "Tu protectora está pendiente de validación: tus mascotas aún no son visibles para los adoptantes";
    expect(pendingValidationText({ role: "SHELTER", shelterValidationStatus: "PENDING" })).toBe(text);
    expect(pendingValidationText({ role: "SHELTER", shelterValidationStatus: "REJECTED" })).toBe(text);
  });

  it("RN-22: a validated shelter, or another role, has no notice", () => {
    expect(pendingValidationText({ role: "SHELTER", shelterValidationStatus: "VALIDATED" })).toBeNull();
    expect(pendingValidationText({ role: "ADOPTER" })).toBeNull();
  });
});

describe("T-58 CU-14 pendingRequestsLabel", () => {
  it("CU-28: counts the pending adoption requests of a pet in its list row", () => {
    expect(pendingRequestsLabel(1)).toBe("1 solicitud · Comparar");
    expect(pendingRequestsLabel(3)).toBe("3 solicitudes · Comparar");
  });

  it("CU-14: without pending requests there is nothing to compare", () => {
    expect(pendingRequestsLabel(0)).toBeNull();
  });
});
