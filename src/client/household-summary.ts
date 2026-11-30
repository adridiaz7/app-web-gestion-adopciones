/**
 * T-47 (adopter profile, option A, 30/11/2026): "Así te ven las protectoras", the household in a
 * few short sentences, written while the adopter answers. Unanswered questions are left out
 * (RN-207: they are optional here). No DOM here, so it can be unit-tested in Node.
 */
import type { Household } from "../shared/api.js";

const TYPE: Record<NonNullable<Household["housingType"]>, string> = { APARTMENT: "un piso", HOUSE: "una casa", OTHER: "otro tipo de vivienda" };
const TENURE: Record<NonNullable<Household["housingTenure"]>, string> = { OWNED: "en propiedad", RENTED: "de alquiler", RENT_TO_OWN: "de alquiler con opción a compra" };

const sentence = (parts: (string | null)[], glue = ", "): string | null => {
  const text = parts.filter((part): part is string => part !== null).join(glue);
  return text === "" ? null : `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
};

/** "sin niños ni otras mascotas", "con niños y sin otras mascotas"… */
function livingWith(children: boolean | null, pets: boolean | null): string | null {
  if (children === null && pets === null) return null;
  if (children === null) return pets ? "con otras mascotas" : "sin otras mascotas";
  if (pets === null) return children ? "con niños" : "sin niños";
  if (children && pets) return "con niños y otras mascotas";
  if (!children && !pets) return "sin niños ni otras mascotas";
  return children ? "con niños y sin otras mascotas" : "sin niños y con otras mascotas";
}

export function householdSentence(x: Household): string | null {
  // "Vive en una casa con jardín o terraza, en propiedad."
  const outdoor = x.hasOutdoorSpace === null ? null : x.hasOutdoorSpace ? "con jardín o terraza" : "sin jardín ni terraza";
  const place = x.housingType ? `vive en ${TYPE[x.housingType]}${outdoor ? ` ${outdoor}` : ""}` : outdoor;
  const home = sentence([place, x.housingTenure ? TENURE[x.housingTenure] : null]);
  // "En un hogar de 2 personas, sin niños ni otras mascotas."
  const members = x.householdMembers === null ? null : `en un hogar de ${String(x.householdMembers)} ${x.householdMembers === 1 ? "persona" : "personas"}`;
  const people = sentence([members, livingWith(x.hasChildren, x.hasOtherPets)]);
  // "Ha tenido mascotas antes; la mascota pasaría 4 h al día sola."
  const experience = x.hasPetExperience === null ? null : x.hasPetExperience ? "ha tenido mascotas antes" : "sería su primera mascota";
  const alone =
    x.hoursAlonePerDay === null ? null : x.hoursAlonePerDay === 0 ? "la mascota no pasaría tiempo sola" : `la mascota pasaría ${String(x.hoursAlonePerDay)} h al día sola`;
  const life = sentence([experience, alone], "; ");

  const all = [home, people, life].filter((s): s is string => s !== null);
  return all.length === 0 ? null : all.join(" ");
}
