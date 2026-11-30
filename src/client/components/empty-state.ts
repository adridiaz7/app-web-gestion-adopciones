import { h, svg } from "../dom.js";
import { icon, iconShapes, type IconName } from "./icons.js";

export interface EmptyStateLink {
  label: string;
  href: string;
}

export interface EmptyStateOptions {
  /** The icon at the centre of the drawing. */
  illustration: IconName;
  title: string;
  text: string;
  /** The clear next step (a primary button). */
  action?: EmptyStateLink | undefined;
  /** A second way out (a secondary button). */
  secondary?: EmptyStateLink | undefined;
  /** A smaller version, in a row, for a section among others (the shelter's inbox). */
  compact?: boolean;
  /** 30/11/2026: straight on the page, without a card, with a larger drawing (the end of discover mode). */
  open?: boolean;
}

/** G4: a simple drawing in the system's colours: the icon on an apricot blob, with a paw and two dots. */
export function illustrationArt(name: IconName): SVGElement {
  return svg(
    "svg",
    { class: "empty-state__art", viewBox: "0 0 120 120", width: "112", height: "112", "aria-hidden": "true", focusable: "false" },
    svg("path", { class: "empty-state__blob", d: "M60 12c22 0 46 13 46 44s-19 52-48 52S14 92 14 62 38 12 60 12Z" }),
    svg("circle", { class: "empty-state__dot", cx: "100", cy: "26", r: "5" }),
    svg("circle", { class: "empty-state__dot", cx: "16", cy: "96", r: "3.5" }),
    svg(
      "svg",
      {
        class: "empty-state__icon",
        x: "32",
        y: "30",
        width: "56",
        height: "56",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "1.5",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      },
      ...iconShapes(name),
    ),
    svg(
      "svg",
      { class: "empty-state__paw", x: "86", y: "78", width: "22", height: "22", viewBox: "0 0 24 24", fill: "currentColor" },
      svg("circle", { cx: "6.5", cy: "10.5", r: "2" }),
      svg("circle", { cx: "9.75", cy: "6.25", r: "2" }),
      svg("circle", { cx: "14.25", cy: "6.25", r: "2" }),
      svg("circle", { cx: "17.5", cy: "10.5", r: "2" }),
      svg("path", { d: "M12 12c-2.6 0-5 3-5 5.1 0 1.5 1.1 2.4 2.5 2.4 1 0 1.6-.5 2.5-.5s1.5.5 2.5.5c1.4 0 2.5-.9 2.5-2.4 0-2.1-2.4-5.1-5-5.1Z" }),
    ),
  );
}

/**
 * G4: an empty list is not a system notice: a drawing, a warm text (tuteo) and a clear next step.
 * The title is a paragraph, so it does not break the heading order of the screen around it.
 */
export function emptyState(options: EmptyStateOptions): HTMLElement {
  if (options.compact) {
    return h(
      "div",
      { class: "empty-state empty-state--compact" },
      h("span", { class: "empty-state__badge" }, icon(options.illustration, 22)),
      h("div", {}, h("p", { class: "empty-state__title" }, options.title), h("p", { class: "empty-state__text" }, options.text)),
    );
  }
  const links = [
    options.action ? h("a", { class: "button button--primary", href: options.action.href }, options.action.label) : null,
    options.secondary ? h("a", { class: "button button--secondary", href: options.secondary.href }, options.secondary.label) : null,
  ];
  return h(
    "div",
    { class: `empty-state${options.open ? " empty-state--open" : ""}` },
    illustrationArt(options.illustration),
    h("p", { class: "empty-state__title" }, options.title),
    h("p", { class: "empty-state__text" }, options.text),
    options.action || options.secondary ? h("div", { class: "empty-state__actions" }, ...links) : null,
  );
}
