/**
 * T-64: the shelter's adoption history, grouped by year of delivery and summarised in one line.
 * No DOM here, so it can be unit-tested in Node.
 */
const YEAR = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Madrid", year: "numeric" });

export interface YearGroup<T> {
  year: number;
  items: T[];
}

/** The items (already sent latest first) by the year of their delivery in Madrid, the latest year first. */
export function groupByYear<T extends { deliveredAt: string }>(items: T[]): YearGroup<T>[] {
  const groups = new Map<number, T[]>();
  for (const item of items) {
    const year = Number(YEAR.format(new Date(item.deliveredAt)));
    groups.set(year, [...(groups.get(year) ?? []), item]);
  }
  return [...groups.entries()].sort(([a], [b]) => b - a).map(([year, list]) => ({ year, items: list }));
}

/** "3 adopciones · 1 devuelta" */
export function historySummary(items: { status: string }[]): string {
  const returned = items.filter((item) => item.status === "RETURNED").length;
  return `${String(items.length)} ${items.length === 1 ? "adopción" : "adopciones"} · ${String(returned)} ${returned === 1 ? "devuelta" : "devueltas"}`;
}

const DAY_MONTH = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "short" });

/** "20 oct", or "8 ene 2027" when the date is not in `year` (the group it is shown in). */
export function dayMonthIn(iso: string, year: number): string {
  const text = DAY_MONTH.format(new Date(iso)).replace(".", "");
  const own = Number(YEAR.format(new Date(iso)));
  return own === year ? text : `${text} ${String(own)}`;
}
