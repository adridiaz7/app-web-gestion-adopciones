import { h } from "../dom.js";
import type { ProcessStatus } from "../process-status.js";

/**
 * T-47: the full process block (pet profile and home). `action` is the element the view builds for
 * `status.action` (the visit dialog, a link…), so this component stays free of API calls.
 */
export function processBlock(status: ProcessStatus, action: HTMLElement | null, heading?: HTMLElement): HTMLElement {
  return h(
    "section",
    { class: `process process--${status.tone}`, "aria-label": "En qué punto estás" },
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
