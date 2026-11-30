import { describe, expect, it } from "vitest";
import type { Household } from "../../src/shared/api.js";
import { householdSentence } from "../../src/client/household-summary.js";

const empty: Household = {
  housingType: null,
  hasOutdoorSpace: null,
  housingTenure: null,
  householdMembers: null,
  hasChildren: null,
  hasOtherPets: null,
  otherPetsDescription: null,
  hasPetExperience: null,
  hoursAlonePerDay: null,
};

const full: Household = {
  housingType: "HOUSE",
  hasOutdoorSpace: true,
  housingTenure: "OWNED",
  householdMembers: 2,
  hasChildren: false,
  hasOtherPets: false,
  otherPetsDescription: null,
  hasPetExperience: true,
  hoursAlonePerDay: 4,
};

describe("T-47 adopter profile: how shelters see the household (option A, 30/11/2026)", () => {
  it("RN-207: a full household in three short sentences", () => {
    expect(householdSentence(full)).toBe(
      "Vive en una casa con jardín o terraza, en propiedad. En un hogar de 2 personas, sin niños ni otras mascotas. Ha tenido mascotas antes; la mascota pasaría 4 h al día sola.",
    );
  });

  it("RN-207: with nothing answered there is nothing to say yet", () => {
    expect(householdSentence(empty)).toBeNull();
  });

  it("leaves out what is not answered", () => {
    expect(householdSentence({ ...empty, housingType: "APARTMENT", hasPetExperience: false })).toBe("Vive en un piso. Sería su primera mascota.");
  });

  it("joins children and other pets in every combination", () => {
    expect(householdSentence({ ...empty, hasChildren: true, hasOtherPets: true })).toBe("Con niños y otras mascotas.");
    expect(householdSentence({ ...empty, hasChildren: true, hasOtherPets: false })).toBe("Con niños y sin otras mascotas.");
    expect(householdSentence({ ...empty, hasChildren: false, hasOtherPets: true })).toBe("Sin niños y con otras mascotas.");
  });

  it("names the kind of rental, a home of one person and a pet never left alone", () => {
    expect(householdSentence({ ...empty, housingTenure: "RENT_TO_OWN", hasOutdoorSpace: false })).toBe("Sin jardín ni terraza, de alquiler con opción a compra.");
    expect(householdSentence({ ...empty, householdMembers: 1 })).toBe("En un hogar de 1 persona.");
    expect(householdSentence({ ...empty, hoursAlonePerDay: 0 })).toBe("La mascota no pasaría tiempo sola.");
  });
});
