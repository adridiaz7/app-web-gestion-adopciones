/**
 * T-47 (homes as an agenda, option B, 1/12/2026): both homes put what has a date in a narrow
 * column, day by day, next to what is pending. No DOM here, so it can be unit-tested in Node.
 */
import { madridDate } from "./madrid-time.js";
import type { PetProcess } from "./process-status.js";

const TZ = "Europe/Madrid";
const WEEKDAY = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, weekday: "short" });
const DAY = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, day: "numeric" });
const MONTH = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, month: "short" });
const clean = (text: string): string => text.replace(".", "");

export interface AgendaDay<T extends { at: string }> {
  /** "2026-12-02", in Madrid. */
  date: string;
  /** "mié" */
  weekday: string;
  /** "2" */
  day: string;
  /** "dic" */
  month: string;
  entries: T[];
}

/** The entries grouped by their Madrid day, soonest first; inside a day, by the hour. */
export function agendaDays<T extends { at: string }>(entries: T[]): AgendaDay<T>[] {
  const days = new Map<string, AgendaDay<T>>();
  for (const entry of [...entries].sort((a, b) => a.at.localeCompare(b.at))) {
    const date = madridDate(entry.at);
    let day = days.get(date);
    if (!day) {
      const instant = new Date(entry.at);
      day = { date, weekday: clean(WEEKDAY.format(instant)), day: DAY.format(instant), month: clean(MONTH.format(instant)), entries: [] };
      days.set(date, day);
    }
    day.entries.push(entry);
  }
  return [...days.values()];
}

export interface AdopterAgendaEntry {
  kind: "visit" | "deadline";
  at: string;
  /** For a visit, when it ends. */
  endsAt?: string;
  petId: number;
  petName: string;
}

/**
 * What has a date for the adopter: the confirmed visits and, RN-116, the last day to request the
 * adoption of a pet already visited. A pending visit waits for the shelter, so it stays out.
 */
export function adopterAgenda(items: PetProcess[]): AdopterAgendaEntry[] {
  const entries = items.flatMap((item): AdopterAgendaEntry[] => {
    const { step, visit } = item.status;
    if (step === "VISIT_CONFIRMED" && visit) return [{ kind: "visit", at: visit.startsAt, endsAt: visit.endsAt, petId: item.petId, petName: item.petName }];
    if (step === "CAN_ADOPT" && visit?.adoptionDeadline) return [{ kind: "deadline", at: visit.adoptionDeadline, petId: item.petId, petName: item.petName }];
    return [];
  });
  return entries.sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * Review of 1/12/2026: with no section to show, the home only points to the agenda when the agenda
 * has a visit in it; a rejected or cancelled visit leaves it empty, so the warm empty state speaks.
 */
export function onlyVisitsAhead(items: PetProcess[]): boolean {
  return items.some((item) => item.status.step === "VISIT_CONFIRMED");
}

/** The shelter's pending kinds with nothing in them, in the inbox's fixed order ("Al día"). */
export function upToDate(counts: { respond: number; decide: number; mark: number }): string[] {
  const kinds: [number, string][] = [
    [counts.respond, "Visitas por responder"],
    [counts.decide, "Adopciones por decidir"],
    [counts.mark, "Ausencias por marcar"],
  ];
  return kinds.filter(([count]) => count === 0).map(([, label]) => label);
}
