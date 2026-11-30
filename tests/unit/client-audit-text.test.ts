import { describe, expect, it } from "vitest";
import { actionText, detailsText } from "../../src/client/audit-text.js";

describe("T-47 client: the audit log in words (CU-43, RN-208)", () => {
  it("CU-43: the shelter validation actions the services write are shown as words", () => {
    expect(actionText("SHELTER_VALIDATED")).toBe("validó la protectora");
    expect(actionText("SHELTER_REJECTED")).toBe("rechazó la protectora");
    expect(actionText("SHELTER_VALIDATION_REVOKED")).toBe("revocó la validación de la protectora");
  });

  it("CU-43: an unknown action shows its code", () => {
    expect(actionText("SOMETHING_NEW")).toBe("SOMETHING_NEW");
  });

  it("RN-208: no details give an empty text", () => {
    expect(detailsText(null)).toBe("");
    expect(detailsText(undefined)).toBe("");
  });

  it("RN-208: before/after shows only what changed, with fields and states in Spanish", () => {
    expect(detailsText({ before: { status: "PENDING" }, after: { status: "CONFIRMED" } })).toBe("Estado: Pendiente → Confirmada");
  });

  it("RN-208: a field that is only in after shows its new value", () => {
    expect(detailsText({ after: { status: "PENDING", visitId: 7 } })).toBe("Estado: Pendiente · Visita: 7");
  });

  it("RN-208: unchanged fields are left out", () => {
    expect(detailsText({ before: { status: "AVAILABLE", name: "Luna" }, after: { status: "RESERVED", name: "Luna" } })).toBe("Estado: Disponible → Reservada");
  });

  it("RN-208: the audited profile and pet fields are translated", () => {
    expect(detailsText({ before: { firstName: "Ana", locality: "Bilbao" }, after: { firstName: "Ane", locality: "Getxo" } })).toBe(
      "Nombre: Ana → Ane · Localidad: Bilbao → Getxo",
    );
    expect(detailsText({ before: { name: "Toby", vaccinated: false }, after: { name: "Tobi", vaccinated: true } })).toBe("Nombre: Toby → Tobi · Vacunada: no → sí");
    expect(detailsText({ before: { openingHours: null }, after: { openingHours: "L-V 10-14" } })).toBe("Horario: — → L-V 10-14");
  });

  it("RN-208: a from/to change uses the same field names and values as before/after", () => {
    expect(detailsText({ status: { from: "PENDING", to: "CONFIRMED" } })).toBe("Estado: Pendiente → Confirmada");
    expect(detailsText({ phone: { from: null, to: "600000000" } })).toBe("Teléfono: — → 600000000");
  });

  it("RN-208: other details are listed field by field", () => {
    expect(detailsText({ reason: "WRONG_PASSWORD" })).toBe("Motivo: contraseña incorrecta");
  });
});
