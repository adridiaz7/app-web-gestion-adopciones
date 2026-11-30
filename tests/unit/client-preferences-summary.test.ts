import { describe, expect, it } from "vitest";
import type { Preferences } from "../../src/shared/api.js";
import { AGE_STOPS, ageRangeLabel, idealPetSentence, monthsToStop, stopToMonths } from "../../src/client/preferences-summary.js";

const species = [
  { id: 1, name: "Perro" },
  { id: 2, name: "Gato" },
];

const none: Preferences = {
  speciesIds: [],
  breedIds: [],
  sizes: [],
  sexes: [],
  activityLevels: [],
  minAgeMonths: null,
  maxAgeMonths: null,
  needsGoodWithChildren: false,
  mustGetAlongWithSpeciesIds: [],
};

describe("T-47 preferences: the age slider (RN-205, decision of 30/11/2026)", () => {
  it("RN-205: the stops are the ages the gallery already offers, plus an open end", () => {
    expect(AGE_STOPS).toEqual([0, 6, 12, 24, 36, 60, 96, 120]);
  });

  it("RN-205: a thumb at its end means no limit (null), any other stop is its age in months", () => {
    expect(stopToMonths(0, "min")).toBeNull();
    expect(stopToMonths(2, "min")).toBe(12);
    expect(stopToMonths(8, "max")).toBeNull();
    expect(stopToMonths(5, "max")).toBe(60);
  });

  it("RN-205: a saved age goes back to its stop; no limit goes to the end", () => {
    expect(monthsToStop(null, "min")).toBe(0);
    expect(monthsToStop(null, "max")).toBe(8);
    expect(monthsToStop(36, "min")).toBe(4);
    expect(monthsToStop(120, "max")).toBe(7);
  });

  it("a minimum between stops goes to the stop below and a maximum to the one above, so the range never narrows", () => {
    expect(monthsToStop(18, "min")).toBe(2);
    expect(monthsToStop(18, "max")).toBe(3);
  });

  it("RN-205: a maximum above the last stop goes to the open end (no limit)", () => {
    expect(monthsToStop(150, "max")).toBe(8);
  });

  it("names the range in words", () => {
    expect(ageRangeLabel(null, null)).toBe("Cualquier edad");
    expect(ageRangeLabel(null, 36)).toBe("Hasta 3 años");
    expect(ageRangeLabel(60, null)).toBe("Desde 5 años");
    expect(ageRangeLabel(6, 24)).toBe("De 6 meses a 2 años");
    expect(ageRangeLabel(12, 12)).toBe("1 año");
  });
});

describe("T-47 preferences: the sentence that describes the ideal pet", () => {
  it("RN-35: with nothing chosen, any pet", () => {
    expect(idealPetSentence(none, species)).toBe("Cualquier mascota: te enseñaremos todas.");
  });

  it("joins species, size, sex, age and energy with the right agreement", () => {
    const prefs: Preferences = { ...none, speciesIds: [1], sizes: ["MEDIUM", "LARGE"], sexes: ["FEMALE"], minAgeMonths: 12, maxAgeMonths: 60, activityLevels: ["LOW"] };
    expect(idealPetSentence(prefs, species)).toBe("Un perro mediano o grande, hembra, de 1 año a 5 años, tranquilo.");
  });

  it("without a species it speaks of 'una mascota', in feminine", () => {
    const prefs: Preferences = { ...none, sizes: ["SMALL"], activityLevels: ["MEDIUM", "HIGH"] };
    expect(idealPetSentence(prefs, species)).toBe("Una mascota pequeña, equilibrada o muy activa.");
  });

  it("both species read as 'un perro o un gato'", () => {
    expect(idealPetSentence({ ...none, speciesIds: [1, 2] }, species)).toBe("Un perro o un gato.");
  });

  it("RN-36, RN-37: living with children and other species close the sentence", () => {
    const prefs: Preferences = { ...none, speciesIds: [2], needsGoodWithChildren: true, mustGetAlongWithSpeciesIds: [1, 2] };
    expect(idealPetSentence(prefs, species)).toBe("Un gato que se lleve bien con niños, con perros y con gatos.");
  });

  it("RN-205: an open age range reads 'de hasta' or 'o más'", () => {
    expect(idealPetSentence({ ...none, maxAgeMonths: 36 }, species)).toBe("Una mascota de hasta 3 años.");
    expect(idealPetSentence({ ...none, minAgeMonths: 96 }, species)).toBe("Una mascota de 8 años o más.");
  });

  it("counts the breeds chosen", () => {
    expect(idealPetSentence({ ...none, speciesIds: [1], breedIds: [4, 5] }, species)).toBe("Un perro de 2 razas concretas.");
    expect(idealPetSentence({ ...none, speciesIds: [1], breedIds: [4] }, species)).toBe("Un perro de 1 raza concreta.");
  });
});
