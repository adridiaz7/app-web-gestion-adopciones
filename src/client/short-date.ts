/**
 * T-47: short Madrid dates for counters and hints ("mié 2 dic", "mié 2 dic, 10:00"), shared by the
 * shelter's inbox and the adopter's home so both always read the same. No DOM here.
 */
const TZ = "Europe/Madrid";
const WEEKDAY = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, weekday: "short" });
const DAY_MONTH = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, day: "numeric", month: "short" });
const TIME = new Intl.DateTimeFormat("es-ES", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "mié 2 dic" */
export const shortDate = (iso: string): string => `${WEEKDAY.format(new Date(iso)).replace(".", "")} ${DAY_MONTH.format(new Date(iso)).replace(".", "")}`;

/** "mié 2 dic, 10:00" */
export const shortDateTime = (iso: string): string => `${shortDate(iso)}, ${TIME.format(new Date(iso))}`;

/** One word or the other by the count ("1 visita", "2 visitas"). */
export const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);
