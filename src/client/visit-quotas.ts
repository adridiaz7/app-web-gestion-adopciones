/**
 * T-47 (decision of 30/11/2026): on /visitas, only the shelters whose quota tells the adopter
 * something, the most limiting first, one row at most; the rest are folded. No DOM here, so it can
 * be unit-tested in Node.
 */
import type { ShelterQuota } from "../shared/api.js";

/** One row of cards. */
export const QUOTAS_IN_VIEW = 3;

const free = (q: ShelterQuota): number => Math.max(q.limit - q.used, 0);

/** 0 = a no-show (RN-89), 1 = a full quota (RN-90), 2 = some visits left. */
const weight = (q: ShelterQuota): number => (q.noShow ? 0 : free(q) === 0 ? 1 : 2);

export function quotasToShow(quotas: ShelterQuota[]): { shown: ShelterQuota[]; folded: ShelterQuota[] } {
  // A shelter with every visit free and no no-show is the normal case: nothing to say.
  const telling = quotas.filter((q) => q.noShow || q.used > 0);
  const ordered = [...telling].sort((a, b) => weight(a) - weight(b) || free(a) - free(b));
  return { shown: ordered.slice(0, QUOTAS_IN_VIEW), folded: ordered.slice(QUOTAS_IN_VIEW) };
}
