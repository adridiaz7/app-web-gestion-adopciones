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
