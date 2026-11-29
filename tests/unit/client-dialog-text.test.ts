import { describe, expect, it } from "vitest";
import { addQuickReason, approvalBody, checkReason } from "../../src/client/dialog-text.js";

describe("T-47: own dialogs instead of window.confirm and window.prompt (pulido-t47.md, fase 2)", () => {
  it("RN-123: a required reason (rejecting an adoption) cannot be empty or only spaces", () => {
    expect(checkReason("", true, "Indica el motivo del rechazo.")).toEqual({ error: "Indica el motivo del rechazo." });
    expect(checkReason("   \n ", true, "Indica el motivo del rechazo.")).toEqual({ error: "Indica el motivo del rechazo." });
  });

  it("RN-129: a required reason (cancelling an adoption) is sent trimmed", () => {
    expect(checkReason("  Ya no podemos acogerla.  ", true, "Indica el motivo de la cancelación.")).toEqual({ reason: "Ya no podemos acogerla." });
  });

  it("RN-96: an optional reason (rejecting a visit) can be empty", () => {
    expect(checkReason("  ", false, "")).toEqual({ reason: "" });
  });

  it("T-47: a reason longer than 1000 characters is rejected, as the server does", () => {
    expect(checkReason("a".repeat(1001), false, "")).toEqual({ error: "El motivo no puede tener más de 1000 caracteres." });
    expect(checkReason("a".repeat(1000), true, "x")).toEqual({ reason: "a".repeat(1000) });
  });

  it("T-47: a quick reason fills an empty text, is added after an existing one and is not repeated", () => {
    expect(addQuickReason("", "Buscamos un hogar con jardín.")).toBe("Buscamos un hogar con jardín.");
    expect(addQuickReason("Gracias por tu interés. ", "Buscamos un hogar con jardín.")).toBe("Gracias por tu interés. Buscamos un hogar con jardín.");
    expect(addQuickReason("Buscamos un hogar con jardín.", "Buscamos un hogar con jardín.")).toBe("Buscamos un hogar con jardín.");
  });

  it("RN-124: approving says the pet is reserved and how many other candidates are not selected", () => {
    const tail = " Se anularán las visitas que aún tenga abiertas y avisaremos a todos.";
    expect(approvalBody("Ane", "Luna", 0)).toBe(`Vas a elegir a Ane para Luna. Pasará a Reservada.${tail}`);
    expect(approvalBody("Ane", "Luna", 1)).toBe(`Vas a elegir a Ane para Luna. Pasará a Reservada. El otro candidato quedará como no seleccionado.${tail}`);
    expect(approvalBody("Ane", "Luna", 3)).toBe(`Vas a elegir a Ane para Luna. Pasará a Reservada. Los otros 3 candidatos quedarán como no seleccionados.${tail}`);
  });
});
