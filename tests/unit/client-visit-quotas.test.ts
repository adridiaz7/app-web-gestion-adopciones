import { describe, expect, it } from "vitest";
import type { ShelterQuota } from "../../src/shared/api.js";
import { quotasToShow } from "../../src/client/visit-quotas.js";

function quota(shelterId: number, used: number, overrides: Partial<ShelterQuota> = {}): ShelterQuota {
  return { shelterId, shelterName: `Protectora ${String(shelterId)}`, shelterLogoUrl: null, used, limit: 3, windowMonths: 3, nextPlaceAt: null, noShow: false, ...overrides };
}

const ids = (list: ShelterQuota[]): number[] => list.map((q) => q.shelterId);

describe("T-47 visits: which shelters' quota is shown (decision of 30/11/2026)", () => {
  it("RN-89, RN-90: a shelter with no visit used and no no-show says nothing new, so it is left out", () => {
    const { shown, folded } = quotasToShow([quota(1, 0), quota(2, 1)]);
    expect(ids(shown)).toEqual([2]);
    expect(folded).toEqual([]);
  });

  it("RN-89: a no-show is shown even with no visit used in the window", () => {
    expect(ids(quotasToShow([quota(1, 0, { noShow: true })]).shown)).toEqual([1]);
  });

  it("what limits the adopter most comes first: a no-show, then a full quota, then the fewest free visits", () => {
    const list = [quota(1, 1), quota(2, 3), quota(3, 2), quota(4, 1, { noShow: true })];
    expect(ids(quotasToShow(list).shown)).toEqual([4, 2, 3]);
  });

  it("shows one row of three at most; the rest are folded, in the same order", () => {
    const list = [quota(1, 1), quota(2, 2), quota(3, 3), quota(4, 1), quota(5, 2)];
    const { shown, folded } = quotasToShow(list);
    expect(ids(shown)).toEqual([3, 2, 5]);
    expect(ids(folded)).toEqual([1, 4]);
  });

  it("with nothing to show, both lists are empty", () => {
    expect(quotasToShow([quota(1, 0), quota(2, 0)])).toEqual({ shown: [], folded: [] });
  });
});
