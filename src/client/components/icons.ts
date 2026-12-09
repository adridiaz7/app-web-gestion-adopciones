import { svg } from "../dom.js";
import type { IconName } from "../icon-names.js";

export type { IconName };

/**
 * T-47 (5): the app's own icons (never emojis). One stroke weight (1.75 in a 24 box), round caps
 * and `currentColor`, so each icon takes the colour of the text next to it.
 */
type Shape = [tag: "path" | "circle" | "rect", attrs: Record<string, string>];

const p = (d: string): Shape => ["path", { d }];
const c = (cx: number, cy: number, r: number): Shape => ["circle", { cx: String(cx), cy: String(cy), r: String(r) }];

const ICONS: Record<IconName, Shape[]> = {
  compass: [c(12, 12, 9), p("M15.5 8.5 13.6 13.6 8.5 15.5 10.4 10.4Z")],
  heart: [p("M12 19.5s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7.5 2.5c0 5.6-7.5 10-7.5 10Z")],
  calendar: [["rect", { x: "3.5", y: "5", width: "17", height: "15.5", rx: "2.5" }], p("M3.5 10h17M8 3v4M16 3v4")],
  chat: [p("M5.5 4.5h13a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H11l-4.5 3.5V17h-1a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2Z"), p("M8 9h8M8 12.5h5")],
  bell: [p("M6 9a6 6 0 0 1 12 0c0 6.5 2.5 8.5 2.5 8.5h-17S6 15.5 6 9Z"), p("M10.3 20.5a1.9 1.9 0 0 0 3.4 0")],
  user: [c(12, 8, 4), p("M4.5 20.5a7.5 7.5 0 0 1 15 0")],
  home: [p("M3.5 11 12 4l8.5 7"), p("M5.5 9.5v11h13v-11"), p("M10 20.5v-5.5h4v5.5")],
  paw: [c(6.5, 10.5, 1.75), c(9.75, 6.25, 1.75), c(14.25, 6.25, 1.75), c(17.5, 10.5, 1.75), p("M12 12c-2.6 0-5 3-5 5.1 0 1.5 1.1 2.4 2.5 2.4 1 0 1.6-.5 2.5-.5s1.5.5 2.5.5c1.4 0 2.5-.9 2.5-2.4 0-2.1-2.4-5.1-5-5.1Z")],
  document: [p("M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5Z"), p("M14 3.5v5h5"), p("M9 13h6M9 16.5h4")],
  clock: [c(12, 12, 9), p("M12 7v5l3.5 2")],
  inbox: [p("M3.5 13.5 6 5h12l2.5 8.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19Z"), p("M3.5 13.5h5l1 2.5h5l1-2.5h5")],
  list: [p("M9 6.5h11M9 12h11M9 17.5h11"), p("M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01")],
  settings: [p("M4 7h9M18 7h2M4 17h3M12 17h8"), c(15.5, 7, 2.25), c(9.5, 17, 2.25)],
  shield: [p("M12 3.5 5 6.5v5c0 4.4 3 8 7 9 4-1 7-4.6 7-9v-5Z")],
  alert: [p("M10.3 4.4 2.9 17.3a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.4a2 2 0 0 0-3.4 0Z"), p("M12 9.5v4M12 17h.01")],
  activity: [p("M3 12h4l2.5-6.5 5 13L17 12h4")],
  search: [c(11, 11, 6.5), p("M16 16l4.5 4.5")],
  key: [c(8, 15, 4.5), p("M11.2 11.8 20 3M16.5 6.5l2.5 2.5M14 9l2 2")],
  mail: [["rect", { x: "3", y: "5.5", width: "18", height: "13", rx: "2.5" }], p("m3.5 7 8.5 6 8.5-6")],
  close: [p("M6.5 6.5l11 11M17.5 6.5l-11 11")],
  clip: [p("M20 11.5 12.4 19a5 5 0 0 1-7.1-7.1l7.8-7.7a3.3 3.3 0 0 1 4.7 4.7l-7.8 7.7a1.7 1.7 0 0 1-2.4-2.4l7.1-7")],
  check: [p("M5 12.5l4.5 4.5L19 7.5")],
  trash: [p("M4.5 7h15M10 7V4.5h4V7M6.5 7l1 13h9l1-13"), p("M10 11v5.5M14 11v5.5")],
  arrowLeft: [p("M19 12H5M11 6l-6 6 6 6")],
  arrowRight: [p("M5 12h14M13 6l6 6-6 6")],
  star: [p("M12 3.8l2.5 5.2 5.6.8-4.1 3.9 1 5.6L12 16.6l-5 2.7 1-5.6-4.1-3.9 5.6-.8Z")],
  eye: [p("M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"), c(12, 12, 3)],
  // 1/12/2026 (owner, option B): the landing's three steps, each with an apricot heart inside.
  searchHeart: [c(10.5, 10.5, 6.5), p("M15.5 15.5l5 5"), ["path", { d: "M10.5 13.2s-2.8-1.7-2.8-3.4a1.5 1.5 0 0 1 2.8-.8 1.5 1.5 0 0 1 2.8.8c0 1.7-2.8 3.4-2.8 3.4Z", class: "icon__heart" }]],
  chatHeart: [p("M5 4.5h14a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2Z"), ["path", { d: "M12 13.6s-3-1.8-3-3.7a1.6 1.6 0 0 1 3-.9 1.6 1.6 0 0 1 3 .9c0 1.9-3 3.7-3 3.7Z", class: "icon__heart" }]],
  homeHeart: [p("M3.5 11.5 12 4.5l8.5 7"), p("M5.5 10v10.5h13V10"), ["path", { d: "M12 18s-3-1.8-3-3.7a1.6 1.6 0 0 1 3-.9 1.6 1.6 0 0 1 3 .9c0 1.9-3 3.7-3 3.7Z", class: "icon__heart" }]],
  eyeOff: [p("M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.3 7.3A16.4 16.4 0 0 0 2.5 12S6 18.5 12 18.5a9.3 9.3 0 0 0 4.7-1.3"), p("M9.9 9.9a3 3 0 0 0 4.2 4.2"), p("M3.5 3.5l17 17")],
  // T-56: «Más» in the bottom tab bar.
  more: [c(5.5, 12, 1.25), c(12, 12, 1.25), c(18.5, 12, 1.25)],
  // «Soy una protectora» (account type): a paw whose pad is a heart.
  pawHeart: [c(5.5, 9.75, 1.6), c(9.25, 5.25, 1.6), c(14.75, 5.25, 1.6), c(18.5, 9.75, 1.6), ["path", { d: "M12 20.75s-4.25-2.5-4.25-5.3a2.25 2.25 0 0 1 4.25-1.2 2.25 2.25 0 0 1 4.25 1.2c0 2.8-4.25 5.3-4.25 5.3Z", class: "icon__heart" }]],
};


/** The shapes of an icon, to draw it inside another SVG (the empty-state illustrations). */
export function iconShapes(name: IconName): SVGElement[] {
  return ICONS[name].map(([tag, attrs]) => svg(tag, attrs));
}

/** A decorative icon: the text next to it says what it means, so it is hidden from screen readers. */
export function icon(name: IconName, size = 20): SVGElement {
  return svg(
    "svg",
    {
      class: "icon",
      viewBox: "0 0 24 24",
      width: String(size),
      height: String(size),
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.75",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
      focusable: "false",
    },
    ...iconShapes(name),
  );
}
