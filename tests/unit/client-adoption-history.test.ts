import { describe, expect, it } from "vitest";
import { dayMonthIn, groupByYear, historySummary } from "../../src/client/adoption-history.js";

const item = (status: "COMPLETED" | "RETURNED", deliveredAt: string) => ({ status, deliveredAt });

describe("T-64 CU-22: the adoption history grouped by year", () => {
  it("groups by the year of the delivery, the latest year first, keeping the order inside each", () => {
    const rows = [item("COMPLETED", "2026-11-14T10:00:00Z"), item("RETURNED", "2026-03-02T10:00:00Z"), item("COMPLETED", "2025-06-01T10:00:00Z")];
    expect(groupByYear(rows)).toEqual([
      { year: 2026, items: [rows[0], rows[1]] },
      { year: 2025, items: [rows[2]] },
    ]);
  });

  it("reads the year in Madrid time: 31 Dec 23:30 UTC is already next year there", () => {
    expect(groupByYear([item("COMPLETED", "2025-12-31T23:30:00Z")]).map((g) => g.year)).toEqual([2026]);
  });

  it("no adoptions, no groups", () => {
    expect(groupByYear([])).toEqual([]);
  });
});

describe("T-64 CU-32: the summary above the history", () => {
  it("counts all the adoptions and how many came back, with the right plurals", () => {
    expect(historySummary([item("COMPLETED", "2026-01-01T10:00:00Z"), item("RETURNED", "2026-01-02T10:00:00Z"), item("COMPLETED", "2026-01-03T10:00:00Z")])).toBe("3 adopciones · 1 devuelta");
    expect(historySummary([item("COMPLETED", "2026-01-01T10:00:00Z"), item("RETURNED", "2026-01-02T10:00:00Z"), item("RETURNED", "2026-01-03T10:00:00Z")])).toBe("3 adopciones · 2 devueltas");
    expect(historySummary([item("COMPLETED", "2026-01-01T10:00:00Z")])).toBe("1 adopción · 0 devueltas");
  });
});

describe("T-64 CU-32: the return date in the group of its delivery year", () => {
  it("shows day and month when the return is in the year of the group", () => {
    expect(dayMonthIn("2026-10-20T10:00:00Z", 2026)).toBe("20 oct");
  });

  it("adds the year when the return falls in another year", () => {
    expect(dayMonthIn("2027-01-08T10:00:00Z", 2026)).toBe("8 ene 2027");
  });
});
