const DAY_KEY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" });
const TIME = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" });
const DATE = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "short" });
const DAY_MS = 24 * 60 * 60 * 1000;

/** The Madrid calendar day of an instant, as a day number (days since 1970-01-01). */
const madridDay = (date: Date): number => Date.parse(`${DAY_KEY.format(date)}T00:00:00Z`) / DAY_MS;

/**
 * T-47, flow 4: one format only, in Madrid time: "Hoy, 10:22", "Ayer, 00:22" or "28 nov, 10:22".
 * "Ayer" is the previous calendar day in Madrid, so it also holds on the 23- and 25-hour days.
 */
export function notificationWhen(iso: string, now: number): string {
  const date = new Date(iso);
  const time = TIME.format(date);
  const daysAgo = madridDay(new Date(now)) - madridDay(date);
  if (daysAgo === 0) return `Hoy, ${time}`;
  if (daysAgo === 1) return `Ayer, ${time}`;
  return `${DATE.format(date)}, ${time}`;
}
