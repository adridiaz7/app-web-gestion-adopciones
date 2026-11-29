import { h, svg } from "../dom.js";

export type NoticeKind = "error" | "success" | "info" | "warning";

/** The stroke of each kind's icon, drawn in SVG (design system §8: colour never goes alone). */
const ICON_PATHS: Record<NoticeKind, string[]> = {
  error: ["M7 7l10 10", "M17 7L7 17"],
  success: ["M5 12.5l4.5 4.5L19 7.5"],
  info: ["M12 11v6", "M12 7h.01"],
  warning: ["M12 6v8", "M12 18h.01"],
};

function noticeIcon(kind: NoticeKind): SVGElement {
  return svg(
    "svg",
    {
      viewBox: "0 0 24 24",
      width: "16",
      height: "16",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2.4",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      focusable: "false",
    },
    ...ICON_PATHS[kind].map((d) => svg("path", { d })),
  );
}

/** A message with icon, title and text (G5: soft background, no border, icon on a tile). */
export function notice(kind: NoticeKind, title: string, text = ""): HTMLElement {
  return h(
    "div",
    { class: `notice notice--${kind}`, role: kind === "error" ? "alert" : "status" },
    h("span", { class: "notice__icon", "aria-hidden": "true" }, noticeIcon(kind)),
    h("div", {}, h("p", { class: "notice__title" }, title), text ? h("p", { class: "notice__text" }, text) : null),
  );
}
