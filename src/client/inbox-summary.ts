/**
 * T-47 (critique of 30/11/2026, shelter inbox, option A): the four counters at the top, each with
 * a hint of how urgent it is, and the order of the sections below. No DOM here, so it can be
 * unit-tested in Node. The deadlines come from the server (RN-94, RN-105).
 */

export interface InboxData {
  pending: { respondBy: string | null }[];
  decide: { oldestRequestAt: string }[];
  attendance: { markBy: string }[];
  upcoming: { startsAt: string }[];
}

export type InboxKey = "respond" | "decide" | "mark" | "upcoming";

export interface InboxTile {
  key: InboxKey;
  count: number;
  label: string;
  hint: string;
  /** RN-94: an answer is due in less than URGENT_HOURS. */
  urgent: boolean;
}

/** Flow 6: under this many hours left to answer, the deadline is urgent (same as the row badges). */
export const URGENT_HOURS = 6;

const TZ = "Europe/Madrid";
const WEEKDAY = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, weekday: "short" });
const DAY_MONTH = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, day: "numeric", month: "short" });
const TIME = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "mié 2 dic" */
const shortDate = (iso: string): string => `${WEEKDAY.format(new Date(iso)).replace(".", "")} ${DAY_MONTH.format(new Date(iso)).replace(".", "")}`;

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);
const earliest = (isos: string[]): string | undefined => [...isos].sort()[0];

/**
 * RN-94: the time left until a deadline, shared by the counter and the row badge so they never
 * disagree: whole hours, "menos de 1 h", or days from 48 h on.
 */
export function timeLeft(iso: string, now: Date = new Date()): { hours: number; text: string; urgent: boolean } {
  const hours = Math.floor((new Date(iso).getTime() - now.getTime()) / 3_600_000);
  const text = hours < 1 ? "menos de 1 h" : hours < 48 ? `${String(hours)} h` : `${String(Math.floor(hours / 24))} días`;
  return { hours, text, urgent: hours < URGENT_HOURS };
}

function waitingSince(iso: string, now: Date): string {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "La más antigua es de hoy";
  if (days === 1) return "La más antigua es de ayer";
  return `La más antigua, hace ${String(days)} días`;
}

/** The four counters, always in the same order so the shelter learns where each one is. */
export function inboxTiles(data: InboxData, now = new Date()): InboxTile[] {
  // At zero, the three pending counters are "up to date"; no upcoming visits is just none.
  const tile = (key: InboxKey, count: number, label: string, hint: string | null, urgent = false): InboxTile =>
    count === 0
      ? { key, count, label, hint: key === "upcoming" ? "Sin visitas confirmadas" : "Al día", urgent: false }
      : { key, count, label, hint: hint ?? "", urgent };

  const firstAnswer = earliest(data.pending.flatMap((p) => (p.respondBy ? [p.respondBy] : [])));
  const due = firstAnswer ? timeLeft(firstAnswer, now) : null;
  const oldest = earliest(data.decide.map((d) => d.oldestRequestAt));
  const markBy = earliest(data.attendance.map((a) => a.markBy));
  const next = earliest(data.upcoming.map((u) => u.startsAt));

  return [
    tile("respond", data.pending.length, plural(data.pending.length, "visita por responder", "visitas por responder"), due ? `La primera vence en ${due.text}` : null, due?.urgent ?? false),
    tile("decide", data.decide.length, plural(data.decide.length, "adopción por decidir", "adopciones por decidir"), oldest ? waitingSince(oldest, now) : null),
    tile("mark", data.attendance.length, plural(data.attendance.length, "ausencia por marcar", "ausencias por marcar"), markBy ? `Hasta el ${shortDate(markBy)}` : null),
    tile("upcoming", data.upcoming.length, plural(data.upcoming.length, "visita próxima", "visitas próximas"), next ? `La próxima: ${shortDate(next)}, ${TIME.format(new Date(next))}` : null),
  ];
}

/**
 * The sections with something, most urgent first: the two with a deadline (answering, RN-94, and
 * marking an absence, RN-105) by the deadline that ends sooner; then deciding adoptions, which has
 * none; then the upcoming visits, which only inform.
 */
export function sectionOrder(data: InboxData): InboxKey[] {
  const withDeadline: { key: InboxKey; at: string }[] = [];
  const firstAnswer = earliest(data.pending.flatMap((p) => (p.respondBy ? [p.respondBy] : [])));
  if (data.pending.length > 0) withDeadline.push({ key: "respond", at: firstAnswer ?? "9999" });
  const markBy = earliest(data.attendance.map((a) => a.markBy));
  if (markBy) withDeadline.push({ key: "mark", at: markBy });
  withDeadline.sort((a, b) => a.at.localeCompare(b.at));
  return [
    ...withDeadline.map((d) => d.key),
    ...(data.decide.length > 0 ? (["decide"] as const) : []),
    ...(data.upcoming.length > 0 ? (["upcoming"] as const) : []),
  ];
}
