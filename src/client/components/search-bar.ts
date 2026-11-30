import { h } from "../dom.js";

let counter = 0;

/**
 * 30/11 · One part of the rounded filter bar (docs/ux-ui/landing.png): a small label above its control.
 * `labelTarget` is the element the label names (the control itself unless it is a wrapper).
 */
export function searchSegment(label: string, control: HTMLElement, labelTarget: HTMLElement = control): HTMLElement {
  const id = `search-segment-${String(++counter)}`;
  const focusable = labelTarget instanceof HTMLInputElement || labelTarget instanceof HTMLSelectElement;
  if (focusable) {
    if (!labelTarget.id) labelTarget.id = `${id}-control`;
    labelTarget.removeAttribute("aria-label");
  } else {
    labelTarget.setAttribute("aria-labelledby", id);
    labelTarget.removeAttribute("aria-label");
  }
  const caption = focusable
    ? h("label", { class: "search-bar__label", id, for: labelTarget.id }, label)
    : h("span", { class: "search-bar__label", id }, label);
  return h("div", { class: "search-bar__segment" }, caption, control);
}
