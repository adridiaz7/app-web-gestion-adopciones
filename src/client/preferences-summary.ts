/**
 * T-47 (decision of 30/11/2026, option A): the preferences tab describes the ideal pet in one
 * sentence while the adopter answers, and asks the age with a two-thumb slider. No DOM here, so it
 * can be unit-tested in Node.
 */
import type { Preferences } from "../shared/api.js";
import { AGE_CHOICES } from "./age.js";
import { pluralEs } from "./plural.js";

/** RN-205: the slider's stops, in months: the same ages the gallery offers; one more stop = no limit. */
export const AGE_STOPS = AGE_CHOICES.map(([months]) => Number(months));
/** The last position of the slider: past the last age, "sin tope". */
export const AGE_OPEN_END = AGE_STOPS.length;

/** Life stages under the slider (decision of 30/11/2026); a visual guide only, they do not filter. */
export const AGE_STAGES = ["Cachorro", "Joven", "Adulto", "Senior"];

type End = "min" | "max";

/** RN-205: a thumb at its own end means no limit (null); any other stop is its age in months. */
export function stopToMonths(stop: number, end: End): number | null {
  if (end === "min" && stop <= 0) return null;
  if (end === "max" && stop >= AGE_OPEN_END) return null;
  return AGE_STOPS[stop] ?? null;
}

/**
 * The stop of a saved age; no limit is the thumb's own end. An age between stops goes outwards
 * (a minimum to the stop below, a maximum to the one above), so the saved range never narrows.
 */
export function monthsToStop(months: number | null, end: End): number {
  if (months === null) return end === "min" ? 0 : AGE_OPEN_END;
  if (end === "max") {
    const above = AGE_STOPS.findIndex((value) => value >= months);
    return above === -1 ? AGE_OPEN_END : above;
  }
  let stop = 0;
  AGE_STOPS.forEach((value, index) => {
    if (value <= months) stop = index;
  });
  return stop;
}

/** RN-205: under a year in months, from a year on in years. */
export function monthsLabel(months: number): string {
  if (months < 12) return months === 1 ? "1 mes" : `${String(months)} meses`;
  const years = Math.floor(months / 12);
  return years === 1 ? "1 año" : `${String(years)} años`;
}

/** The range in words, next to the slider. */
export function ageRangeLabel(min: number | null, max: number | null): string {
  if (min === null && max === null) return "Cualquier edad";
  if (min === null && max !== null) return `Hasta ${monthsLabel(max)}`;
  if (min !== null && max === null) return `Desde ${monthsLabel(min)}`;
  if (min === max && min !== null) return monthsLabel(min);
  return `De ${monthsLabel(min ?? 0)} a ${monthsLabel(max ?? 0)}`;
}

/** "a", "a o b", "a, b o c" (or "y"). */
function list(items: string[], last: "o" | "y"): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} ${last} ${items[items.length - 1] ?? ""}`;
}

const SIZE: Record<Preferences["sizes"][number], [masculine: string, feminine: string]> = {
  SMALL: ["pequeño", "pequeña"],
  MEDIUM: ["mediano", "mediana"],
  LARGE: ["grande", "grande"],
};
const ENERGY: Record<Preferences["activityLevels"][number], [masculine: string, feminine: string]> = {
  LOW: ["tranquilo", "tranquila"],
  MEDIUM: ["equilibrado", "equilibrada"],
  HIGH: ["muy activo", "muy activa"],
};
const SEX: Record<Preferences["sexes"][number], string> = { MALE: "macho", FEMALE: "hembra" };

/**
 * "Un perro mediano o grande, hembra, de 1 año a 5 años, tranquilo, que se lleve bien con niños."
 * Every species of the catalogue is masculine in Spanish ("perro", "gato"); without one, "una
 * mascota" in feminine. RN-35: nothing chosen means any pet.
 */
export function idealPetSentence(prefs: Preferences, species: { id: number; name: string }[]): string {
  const name = (id: number): string => species.find((s) => s.id === id)?.name.toLowerCase() ?? "";
  const chosen = prefs.speciesIds.map(name).filter((n) => n !== "");
  const feminine = chosen.length === 0;
  const pick = (pair: [string, string]): string => (feminine ? pair[1] : pair[0]);

  const noun = feminine ? "una mascota" : list(chosen.map((n) => `un ${n}`), "o");
  const sizes = prefs.sizes.map((s) => pick(SIZE[s]));
  const head = sizes.length > 0 ? `${noun} ${list(sizes, "o")}` : noun;

  const segments: string[] = [];
  if (prefs.breedIds.length > 0) segments.push(`de ${String(prefs.breedIds.length)} ${prefs.breedIds.length === 1 ? "raza concreta" : "razas concretas"}`);
  if (prefs.sexes.length === 1 && prefs.sexes[0]) segments.push(SEX[prefs.sexes[0]]);
  const { minAgeMonths: min, maxAgeMonths: max } = prefs;
  if (min !== null && max !== null) segments.push(min === max ? `de ${monthsLabel(min)}` : `de ${monthsLabel(min)} a ${monthsLabel(max)}`);
  else if (max !== null) segments.push(`de hasta ${monthsLabel(max)}`);
  else if (min !== null) segments.push(`de ${monthsLabel(min)} o más`);
  if (prefs.activityLevels.length > 0) segments.push(list(prefs.activityLevels.map((a) => pick(ENERGY[a])), "o"));

  const along = [...(prefs.needsGoodWithChildren ? ["niños"] : []), ...prefs.mustGetAlongWithSpeciesIds.map((id) => pluralEs(name(id)))];
  if (chosen.length === 0 && sizes.length === 0 && segments.length === 0 && along.length === 0) return "Cualquier mascota: te enseñaremos todas.";

  // A segment that starts with "de" follows the noun directly; the others go after a comma.
  let sentence = head;
  segments.forEach((segment, index) => {
    sentence += index === 0 && segment.startsWith("de ") ? ` ${segment}` : `, ${segment}`;
  });
  if (along.length > 0) sentence += `${segments.length > 0 ? "," : ""} que se lleve bien ${list(along.map((a) => `con ${a}`), "y")}`;
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
}
