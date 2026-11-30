/**
 * T-47 (visit dialog, mockup app-adoptante/05, 30/11/2026): the available slots (RN-194) laid out
 * by week, Monday to Sunday, in Madrid days. No DOM here, so it can be unit-tested in Node.
 */
import type { AvailableSlot } from "../shared/api.js";
import { madridDate } from "./madrid-time.js";

export interface SlotDay {
  /** "2026-12-02", a Madrid day. */
  date: string;
  slots: AvailableSlot[];
}

export interface SlotWeek {
  /** Seven days, Monday first. */
  days: SlotDay[];
}

const DAY_MS = 86_400_000;
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Dates as UTC midnights: plain calendar arithmetic, with no time zone in the way. */
const toTime = (date: string): number => Date.parse(`${date}T00:00:00Z`);
const toDate = (time: number): string => new Date(time).toISOString().slice(0, 10);
/** The Monday of that date's week. */
const mondayOf = (date: string): number => {
  const time = toTime(date);
  const weekday = (new Date(time).getUTCDay() + 6) % 7; // Monday = 0
  return time - weekday * DAY_MS;
};

export function slotWeeks(slots: AvailableSlot[]): SlotWeek[] {
  if (slots.length === 0) return [];
  const byDay = new Map<string, AvailableSlot[]>();
  for (const slot of [...slots].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
    const date = madridDate(slot.startsAt);
    byDay.set(date, [...(byDay.get(date) ?? []), slot]);
  }
  const dates = [...byDay.keys()].sort();
  const first = mondayOf(dates[0] ?? "");
  const last = mondayOf(dates[dates.length - 1] ?? "");
  const weeks: SlotWeek[] = [];
  for (let monday = first; monday <= last; monday += 7 * DAY_MS) {
    weeks.push({
      days: Array.from({ length: 7 }, (_, index) => {
        const date = toDate(monday + index * DAY_MS);
        return { date, slots: byDay.get(date) ?? [] };
      }),
    });
  }
  return weeks;
}

/** "Semana del 7 al 13 de diciembre", or with both months when the week crosses one. */
export function weekLabel(monday: string): string {
  const start = new Date(toTime(monday));
  const end = new Date(toTime(monday) + 6 * DAY_MS);
  const startMonth = MONTHS[start.getUTCMonth()] ?? "";
  const endMonth = MONTHS[end.getUTCMonth()] ?? "";
  const from = startMonth === endMonth ? String(start.getUTCDate()) : `${String(start.getUTCDate())} de ${startMonth}`;
  return `Semana del ${from} al ${String(end.getUTCDate())} de ${endMonth}`;
}
