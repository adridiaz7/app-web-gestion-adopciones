import { getAdoptionEligibility } from "../api/adoptions.js";
import { h } from "../dom.js";
import { keepAfterEligibility, type ProcessStatus, type ProcessStep } from "../process-status.js";

let blockCount = 0;

/**
 * T-47: the full process block (pet profile and home). `action` is the element the view builds for
 * `status.action` (the visit dialog, a link…). With a `heading` (home), the block is named after it.
 */
export function processBlock(status: ProcessStatus, action: HTMLElement | null, heading?: HTMLElement): HTMLElement {
  const labelling: Record<string, string> = {};
  if (heading) {
    blockCount += 1;
    heading.id = `process-${String(blockCount)}`;
    labelling["aria-labelledby"] = heading.id;
  } else {
    labelling["aria-label"] = "En qué punto estás";
  }
  return h(
    "section",
    { class: `process process--${status.tone}`, ...labelling },
    heading ?? null,
    status.badge ? h("span", { class: `badge badge--${status.tone}` }, status.badge) : null,
    h("p", { class: "process__text" }, status.text),
    action ? h("div", { class: "process__action" }, action) : null,
  );
}

/** T-47: the mini version (visit rows and favourite cards): the same badge colours, the short text. */
export function processMini(status: ProcessStatus): HTMLElement | null {
  if (!status.mini) return null;
  return h("span", { class: `badge badge--${status.tone} process-mini` }, status.mini);
}

/** T-47: the link to the visits list that several steps share. */
export function myVisitsLink(): HTMLElement {
  return h("a", { class: "process__link", href: "/visitas" }, "Ver en Mis visitas");
}

/** T-47: whether a step the lists cannot confirm still holds, asking the server (keepAfterEligibility). */
export function stillHolds(step: ProcessStep, petId: number): Promise<boolean> {
  if (step !== "CAN_ADOPT" && step !== "VISIT_EXPIRED") return Promise.resolve(true);
  return getAdoptionEligibility(petId).then(
    (r) => keepAfterEligibility(step, r.eligibility),
    () => keepAfterEligibility(step, null),
  );
}
