import { describe, expect, it } from "vitest";
import type { PetProfile } from "../../src/shared/api.js";
import { petFacts } from "../../src/client/pet-facts.js";

function pet(overrides: Partial<PetProfile>): PetProfile {
  return {
    id: 1,
    name: "Luna",
    description: "",
    speciesName: "Perro",
    breedName: "Mestizo / Desconocida",
    birthDate: "2024-01-01",
    sex: "FEMALE",
    size: "MEDIUM",
    activityLevel: "MEDIUM",
    goodWithChildren: "UNKNOWN",
    getsAlongWith: [],
    vaccinated: true,
    dewormed: true,
    sterilized: false,
    microchipped: true,
    specialNeeds: null,
    photos: [],
    shelter: { id: 1, name: "Can Solo", logoUrl: null, locality: "Bilbao", provinceName: "Bizkaia" },
    ...overrides,
  };
}

describe("T-47 pet profile: 'Lo que debes saber' (option B, 30/11/2026)", () => {
  it("character: the energy level, in words that agree with the pet's sex", () => {
    expect(petFacts(pet({ activityLevel: "HIGH", sex: "FEMALE" })).character).toEqual([
      { mark: null, text: "Muy activa: necesita ejercicio y juego cada día." },
    ]);
    expect(petFacts(pet({ activityLevel: "LOW", sex: "MALE" })).character[0]?.text).toBe("Tranquilo: le van los paseos cortos y la vida en casa.");
  });

  it("RN-36: living with children, yes, no or unknown, each with its mark", () => {
    expect(petFacts(pet({ goodWithChildren: "YES" })).living[0]).toEqual({ mark: "yes", text: "Se lleva bien con niños" });
    expect(petFacts(pet({ goodWithChildren: "NO" })).living[0]).toEqual({ mark: "no", text: "No se lleva bien con niños" });
    expect(petFacts(pet({ goodWithChildren: "UNKNOWN" })).living[0]).toEqual({ mark: "unknown", text: "Con niños: la protectora aún no lo sabe" });
  });

  it("RN-46: one line per species with a record; with none, other animals are unknown", () => {
    const withRecords = pet({ getsAlongWith: [{ speciesName: "Gato", getsAlong: true }, { speciesName: "Perro", getsAlong: false }] });
    expect(petFacts(withRecords).living.slice(1)).toEqual([
      { mark: "yes", text: "Se lleva bien con gatos" },
      { mark: "no", text: "No se lleva bien con perros" },
    ]);
    expect(petFacts(pet({ getsAlongWith: [] })).living[1]).toEqual({ mark: "unknown", text: "Con otros animales: la protectora aún no lo sabe" });
  });

  it("health: a check per item, in the pet's grammatical gender", () => {
    expect(petFacts(pet({ sex: "FEMALE" })).health).toEqual([
      { mark: "yes", text: "Vacunada" },
      { mark: "yes", text: "Desparasitada" },
      { mark: "no", text: "Sin esterilizar" },
      { mark: "yes", text: "Con microchip" },
      { mark: null, text: "Sin necesidades especiales" },
    ]);
    const male = petFacts(pet({ sex: "MALE", vaccinated: false, dewormed: false, sterilized: true, microchipped: false })).health;
    expect(male.slice(0, 4).map((f) => f.text)).toEqual(["Sin vacunar", "Sin desparasitar", "Esterilizado", "Sin microchip"]);
  });

  it("special needs are named when there are any", () => {
    expect(petFacts(pet({ specialNeeds: "Dieta sin cereales" })).health[4]).toEqual({ mark: "note", text: "Necesidades especiales: dieta sin cereales" });
  });

  it("an acronym at the start of the special needs keeps its capitals", () => {
    expect(petFacts(pet({ specialNeeds: "FIV positivo" })).health[4]?.text).toBe("Necesidades especiales: FIV positivo");
  });
});
