import { h, svg } from "../dom.js";

/** G3: a dog's face drawn in line (the app's own drawing, never an emoji), in the colour of the text. */
function petDrawing(): SVGElement {
  return svg(
    "svg",
    {
      class: "pet-placeholder__art",
      viewBox: "0 0 64 64",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2.5",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
      focusable: "false",
    },
    svg("path", { d: "M19 28c0-9 5.8-15 13-15s13 6 13 15v6c0 9-5.8 16-13 16s-13-7-13-16Z" }),
    svg("path", { d: "M20 21c-5.5-1-10 3-10 9.5 0 4 2 7 5 8 2.5-4 4-10 5-17.5Z" }),
    svg("path", { d: "M44 21c5.5-1 10 3 10 9.5 0 4-2 7-5 8-2.5-4-4-10-5-17.5Z" }),
    svg("circle", { cx: "26.5", cy: "30", r: "1.4", fill: "currentColor" }),
    svg("circle", { cx: "37.5", cy: "30", r: "1.4", fill: "currentColor" }),
    svg("path", { d: "M29.5 37.5h5L32 40.5Z", fill: "currentColor" }),
    svg("path", { d: "M32 40.5v2.5M28.5 44.5c1.8 1.4 5.2 1.4 7 0" }),
  );
}

export interface PetPlaceholderOptions {
  /** "Sin foto todavía" under the drawing; left out in the small thumbnails. */
  caption?: boolean;
  /** Announced by screen readers (the pet's profile says "Sin foto"); otherwise it is decorative. */
  label?: string;
}

/**
 * G3: what a pet without photos shows instead of its photo: the drawing in Arcilla on Avena and,
 * if there is room, "Sin foto todavía" in Small Corteza. `className` gives it the photo's size.
 */
export function petPlaceholder(className: string, options: PetPlaceholderOptions = {}): HTMLElement {
  const { caption = true, label } = options;
  return h(
    "div",
    { class: `${className} pet-placeholder`, ...(label ? { role: "img", "aria-label": label } : { "aria-hidden": "true" }) },
    petDrawing(),
    caption ? h("span", { class: "pet-placeholder__text" }, "Sin foto todavía") : null,
  );
}
