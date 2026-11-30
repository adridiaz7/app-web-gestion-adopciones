/**
 * T-47 (pet profile, option B, 30/11/2026): "Lo que debes saber" in three columns (character,
 * living together, health), each fact a short sentence with its mark. No DOM here, so it can be
 * unit-tested in Node. The marks are always drawn with their text, never colour alone.
 */
import type { PetProfile } from "../shared/api.js";
import { pluralEs } from "./plural.js";

/** yes ✓, no ✕, unknown ?, note ! (special needs); null = a plain fact. */
export type FactMark = "yes" | "no" | "unknown" | "note" | null;

export interface Fact {
  mark: FactMark;
  text: string;
}

export interface PetFacts {
  character: Fact[];
  living: Fact[];
  health: Fact[];
}

const ENERGY: Record<PetProfile["activityLevel"], [masculine: string, feminine: string, rest: string]> = {
  LOW: ["Tranquilo", "Tranquila", "le van los paseos cortos y la vida en casa."],
  MEDIUM: ["Equilibrado", "Equilibrada", "paseos diarios y sus ratos de juego."],
  HIGH: ["Muy activo", "Muy activa", "necesita ejercicio y juego cada día."],
};

const UNKNOWN = "la protectora aún no lo sabe";

/** "Dieta sin cereales" → "dieta sin cereales", but an acronym keeps its capitals ("FIV positivo"). */
const lowerFirst = (text: string): string => (/^\p{Lu}\p{Lu}/u.test(text) ? text : `${text.charAt(0).toLowerCase()}${text.slice(1)}`);

export function petFacts(pet: PetProfile): PetFacts {
  const female = pet.sex === "FEMALE";
  const agree = (masculine: string): string => (female ? `${masculine.slice(0, -1)}a` : masculine);
  const [energyM, energyF, energyRest] = ENERGY[pet.activityLevel];

  const children: Fact =
    pet.goodWithChildren === "YES"
      ? { mark: "yes", text: "Se lleva bien con niños" }
      : pet.goodWithChildren === "NO"
        ? { mark: "no", text: "No se lleva bien con niños" }
        : { mark: "unknown", text: `Con niños: ${UNKNOWN}` };
  // RN-46: only the species with a record; without any, other animals are unknown.
  const animals: Fact[] =
    pet.getsAlongWith.length === 0
      ? [{ mark: "unknown", text: `Con otros animales: ${UNKNOWN}` }]
      : pet.getsAlongWith.map((g) => {
          const species = pluralEs(g.speciesName).toLowerCase();
          return g.getsAlong ? { mark: "yes", text: `Se lleva bien con ${species}` } : { mark: "no", text: `No se lleva bien con ${species}` };
        });

  const check = (done: boolean, masculine: string, without: string): Fact => (done ? { mark: "yes", text: agree(masculine) } : { mark: "no", text: without });
  const needs = pet.specialNeeds?.trim();

  return {
    character: [{ mark: null, text: `${female ? energyF : energyM}: ${energyRest}` }],
    living: [children, ...animals],
    health: [
      check(pet.vaccinated, "Vacunado", "Sin vacunar"),
      check(pet.dewormed, "Desparasitado", "Sin desparasitar"),
      check(pet.sterilized, "Esterilizado", "Sin esterilizar"),
      pet.microchipped ? { mark: "yes", text: "Con microchip" } : { mark: "no", text: "Sin microchip" },
      needs ? { mark: "note", text: `Necesidades especiales: ${lowerFirst(needs)}` } : { mark: null, text: "Sin necesidades especiales" },
    ],
  };
}
