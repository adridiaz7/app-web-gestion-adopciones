/**
 * T-47 (critique of 30/11/2026, home): inside each group of the adopter's home, the most urgent
 * process first. No DOM here, so it can be unit-tested in Node.
 */
import type { PetProcess, ProcessStep } from "./process-status.js";

/** The instant that makes a process urgent: the adoption deadline (RN-116), the visit, or the request. */
function urgencyKey({ status }: PetProcess): string {
  if (status.step === "CAN_ADOPT" && status.visit?.adoptionDeadline) return status.visit.adoptionDeadline;
  if (status.visit) return status.visit.startsAt;
  if (status.adoption) return status.adoption.requestedAt;
  return "";
}

/**
 * Review of 30/11/2026: the instants of different steps mean different things (a deadline ahead,
 * a request behind), so they are never compared. Inside a group, the step that can expire goes
 * first: the adoption to request (RN-116) before an approved one, and a pending visit (RN-94: the
 * shelter has a deadline) before an adoption request.
 */
const STEP_RANK: Partial<Record<ProcessStep, number>> = { CAN_ADOPT: 0, APPROVED: 1, VISIT_CONFIRMED: 2, VISIT_PENDING: 3, REQUESTED: 4, ADOPTED_BY_YOU: 5 };
const rank = (item: PetProcess): number => STEP_RANK[item.status.step] ?? 9;

/** A new list, by step and then by that instant (soonest first); the grouping stays with the view. */
export function byUrgency(items: PetProcess[]): PetProcess[] {
  return [...items].sort((a, b) => rank(a) - rank(b) || urgencyKey(a).localeCompare(urgencyKey(b)));
}

export interface HomeCounts {
  /** "Te toca a ti" */
  yourTurn: number;
  /** "Próximas visitas" */
  upcoming: number;
  /** "Esperando a la protectora" */
  waiting: number;
}

const count = (n: number, one: string, many: string): string => `${String(n)} ${n === 1 ? one : many}`;

/** T-47 (critique of 30/11/2026): the line under "Hola, {nombre}"; null when nothing is under way. */
export function homeSummary({ yourTurn, upcoming, waiting }: HomeCounts): string | null {
  const parts = [
    yourTurn > 0 ? count(yourTurn, "cosa por hacer", "cosas por hacer") : null,
    upcoming > 0 ? count(upcoming, "visita próxima", "visitas próximas") : null,
    waiting > 0 ? count(waiting, "solicitud esperando a la protectora", "solicitudes esperando a la protectora") : null,
  ].filter((part): part is string => part !== null);
  if (parts.length === 0) return null;
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
  return `Tienes ${list}.`;
}
