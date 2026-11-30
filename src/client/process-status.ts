/**
 * T-47 (pulido-t47.md, flows 3 and 4): one answer to "where am I with this pet", shared by the pet's
 * profile, home, the visits list and favourites. No DOM here, so it can be unit-tested in Node.
 * The deadlines come from the server (RN-94, RN-116); nothing is computed from configuration here.
 */
import type { AdopterAdoptionsResponse, AdopterVisit, AdoptionEligibilityResponse, PetStatus } from "../shared/api.js";
import type { StatusTone } from "./status-tone.js";

type Adoption = AdopterAdoptionsResponse["adoptions"][number];

export type ProcessStep =
  | "ADOPTED_BY_YOU"
  | "APPROVED"
  | "REQUESTED"
  | "RESERVED_OTHER"
  | "ADOPTED_OTHER"
  | "VISIT_PENDING"
  | "VISIT_CONFIRMED"
  | "CAN_ADOPT"
  | "VISIT_EXPIRED"
  | "RESTRICTED"
  | "NOT_STARTED";

/** What the view puts as the block's action; the view turns it into a link, a button or a dialog. */
export type ProcessAction = "REQUEST_VISIT" | "REQUEST_ADOPTION" | "CHAT" | "MY_VISITS" | null;

/** `sex: null` when the caller does not know it (the texts then avoid gendered words). */
export interface ProcessPet {
  id: number;
  name: string;
  sex: "MALE" | "FEMALE" | null;
  status: PetStatus;
}

export interface ProcessInput {
  pet: ProcessPet;
  /** All the adopter's visits; only this pet's count. */
  visits: AdopterVisit[];
  /** All the adopter's adoptions; only this pet's count. */
  adoptions: Adoption[];
  /** RN-118 and similar: the server's reason why the adopter cannot go on with this pet. */
  restriction?: string | null;
  now?: Date;
}

export interface ProcessStatus {
  step: ProcessStep;
  tone: StatusTone;
  /** The badge label, the same words as the badges of visits and adoptions; null = no badge. */
  badge: string | null;
  /** The full sentence (profile and home). */
  text: string;
  /** The short version (visit rows and favourite cards); "" when there is nothing to say. */
  mini: string;
  action: ProcessAction;
  /** The visit or adoption the status is about, if any (for links and dialogs). */
  visit?: AdopterVisit;
  adoption?: Adoption;
}

const TZ = "Europe/Madrid";
const WEEKDAY = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, weekday: "long" });
const WEEKDAY_SHORT = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, weekday: "short" });
const DAY_NUMBER = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, day: "numeric" });
const DAY_MONTH = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, day: "numeric", month: "long" });
const TIME = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "30 de noviembre" */
const dayMonth = (iso: string): string => DAY_MONTH.format(new Date(iso));
/** "lunes 30 de noviembre" */
const longDay = (iso: string): string => `${WEEKDAY.format(new Date(iso))} ${dayMonth(iso)}`;
/** "lun 30" */
const shortDay = (iso: string): string => `${WEEKDAY_SHORT.format(new Date(iso)).replace(".", "")} ${DAY_NUMBER.format(new Date(iso))}`;
const time = (iso: string): string => TIME.format(new Date(iso));
/** "lunes 30 de noviembre, 10:00–11:00" */
const slot = (v: AdopterVisit): string => `${longDay(v.startsAt)}, ${time(v.startsAt)}–${time(v.endsAt)}`;

/** Gender agreement with the pet ("reservado" / "reservada"); null sex → the caller uses a neutral text. */
const ending = (pet: ProcessPet): string => (pet.sex === "FEMALE" ? "a" : "o");

export function processStatus({ pet, visits, adoptions, restriction = null, now = new Date() }: ProcessInput): ProcessStatus | null {
  if (pet.status === "UNLISTED") return null;
  const mine = adoptions.filter((a) => a.petId === pet.id);
  const own = visits.filter((v) => v.petId === pet.id);
  const o = ending(pet);
  const known = pet.sex !== null;

  // The adopter's own adoption leads (RN-119: at most one open request per pet).
  const completedAdoption = mine.find((a) => a.status === "COMPLETED");
  if (completedAdoption) {
    return { step: "ADOPTED_BY_YOU", tone: "success", badge: "Completada", text: `${pet.name} ya vive contigo.`, mini: known ? `Adoptad${o} por ti` : "Ya vive contigo", action: null, adoption: completedAdoption };
  }
  const approved = mine.find((a) => a.status === "APPROVED");
  if (approved) {
    const chat = "Podéis acordar los detalles de la adopción por el chat.";
    return {
      step: "APPROVED",
      tone: "sky",
      badge: "Aprobada",
      text: known ? `La protectora te ha elegido: ${pet.name} queda reservad${o} para ti. ${chat}` : `La protectora te ha elegido para adoptar a ${pet.name}. ${chat}`,
      mini: known ? `Reservad${o} para ti` : "Te ha elegido la protectora",
      action: "CHAT",
      adoption: approved,
    };
  }
  const pending = mine.find((a) => a.status === "PENDING");
  if (pending) {
    return {
      step: "REQUESTED",
      tone: "neutral",
      badge: "Solicitud pendiente",
      text: `Enviaste la solicitud el ${dayMonth(pending.requestedAt)}. La protectora está revisando a los candidatos.`,
      mini: "Solicitud enviada",
      action: "MY_VISITS",
      adoption: pending,
    };
  }

  // RN-124: reserved or adopted by another family.
  if (pet.status === "RESERVED") {
    const text = known ? `${pet.name} está reservad${o} para otra familia.` : `${pet.name} ya tiene otra familia en camino.`;
    return { step: "RESERVED_OTHER", tone: "apricot", badge: "Reservada", text, mini: "Reservada", action: null };
  }
  if (pet.status === "ADOPTED") {
    return { step: "ADOPTED_OTHER", tone: "apricot", badge: "Adoptada", text: `${pet.name} ya ha encontrado hogar.`, mini: "Adoptada", action: null };
  }

  // An open visit (the soonest first).
  const open = own.filter((v) => v.status === "PENDING" || v.status === "CONFIRMED").sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  if (open?.status === "PENDING") {
    const deadline = open.respondBy ? ` (antes del ${longDay(open.respondBy)} a las ${time(open.respondBy)})` : "";
    return {
      step: "VISIT_PENDING",
      tone: "neutral",
      badge: "Pendiente",
      text: `Pediste visita para el ${slot(open)}. Falta que la protectora la confirme${deadline}.`,
      mini: `Por confirmar · ${shortDay(open.startsAt)}`,
      action: "MY_VISITS",
      visit: open,
    };
  }
  if (open) {
    return {
      step: "VISIT_CONFIRMED",
      tone: "sky",
      badge: "Confirmada",
      text: `Tu visita: ${slot(open)}.`,
      mini: `Visita el ${shortDay(open.startsAt)} · ${time(open.startsAt)}`,
      action: "MY_VISITS",
      visit: open,
    };
  }

  if (restriction) return { step: "RESTRICTED", tone: "error", badge: null, text: restriction, mini: "", action: null };

  // RN-113, RN-116: the latest completed visit decides whether the adoption can be requested.
  const done = own.filter((v) => v.status === "COMPLETED" && v.adoptionDeadline).sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0];
  if (done?.adoptionDeadline) {
    if (new Date(done.adoptionDeadline).getTime() >= now.getTime()) {
      return {
        step: "CAN_ADOPT",
        tone: "success",
        badge: "Realizada",
        text: `Visitaste a ${pet.name} el ${dayMonth(done.startsAt)}. Puedes pedir su adopción hasta el ${dayMonth(done.adoptionDeadline)}.`,
        mini: "Ya puedes pedir su adopción",
        action: "REQUEST_ADOPTION",
        visit: done,
      };
    }
    return {
      step: "VISIT_EXPIRED",
      tone: "warning",
      badge: "Fuera de plazo",
      text: `Tu visita del ${dayMonth(done.startsAt)} ya no vale para pedir la adopción: su plazo terminó el ${dayMonth(done.adoptionDeadline)}. Pide otra visita.`,
      mini: "Pide otra visita",
      action: "REQUEST_VISIT",
      visit: done,
    };
  }

  const meet = pet.sex === null ? `conoce a ${pet.name}` : pet.sex === "FEMALE" ? "conócela" : "conócele";
  const text = pet.sex === null ? `Para adoptar, primero ${meet} en una visita.` : `Para adoptar a ${pet.name}, primero ${meet} en una visita.`;
  return { step: "NOT_STARTED", tone: "neutral", badge: null, text, mini: "", action: "REQUEST_VISIT" };
}

export interface PetProcess {
  petId: number;
  petName: string;
  photoUrl: string | null;
  status: ProcessStatus;
}

/**
 * T-47 (home): the status of every pet the adopter has a visit or an adoption with, in order of
 * first appearance. The lists carry neither the pet's sex nor its status, so the texts stay neutral
 * and the pet counts as available (the caller checks RN-113 before offering the adoption).
 */
export function processByPet(visits: AdopterVisit[], adoptions: Adoption[], now = new Date()): PetProcess[] {
  const pets = new Map<number, { name: string; photoUrl: string | null }>();
  for (const v of visits) if (!pets.has(v.petId)) pets.set(v.petId, { name: v.petName, photoUrl: v.photoUrl });
  for (const a of adoptions) if (!pets.has(a.petId)) pets.set(a.petId, { name: a.petName, photoUrl: null });
  const list: PetProcess[] = [];
  for (const [petId, { name, photoUrl }] of pets) {
    const status = processStatus({ pet: { id: petId, name, sex: null, status: "AVAILABLE" }, visits, adoptions, now });
    if (status) list.push({ petId, petName: name, photoUrl, status });
  }
  return list;
}

/** "30 de noviembre", for texts that reuse the block's dates. */
export const formatDayMonth = dayMonth;

/** "martes 1 de diciembre a las 10:00" (RN-94: until when the shelter has to answer). */
export const formatDeadline = (iso: string): string => `${longDay(iso)} a las ${time(iso)}`;

type Eligibility = AdoptionEligibilityResponse["eligibility"];

/**
 * T-47: the lists know neither whether the pet is still available nor the adopter's restrictions
 * at its shelter, so the server's adoption check confirms the two steps that invite to act:
 * "Solicitar adopción" only while it is allowed (RN-113, RN-118, RN-124), and "another visit" only
 * when the expired visit is the only obstacle (RN-116, RN-89). `null` = the check failed.
 */
export function keepAfterEligibility(step: ProcessStep, eligibility: Eligibility | null): boolean {
  if (step === "CAN_ADOPT") return eligibility === null || eligibility.canRequest;
  if (step === "VISIT_EXPIRED") return eligibility?.reason === "VISIT_EXPIRED";
  return true;
}
