import { h, svg } from "../dom.js";
import { icon, type IconName } from "./icons.js";

export const APP_NAME = "Lagun";

/** G8: the app's mark, a paw print drawn in SVG (ink on the apricot circle of .brand__logo). */
export function pawMark(): SVGElement {
  return svg(
    "svg",
    { viewBox: "0 0 24 24", width: "22", height: "22", fill: "currentColor", "aria-hidden": "true", focusable: "false" },
    svg("ellipse", { cx: "6.2", cy: "10.4", rx: "2.1", ry: "2.6", transform: "rotate(-18 6.2 10.4)" }),
    svg("ellipse", { cx: "9.9", cy: "6.6", rx: "2.2", ry: "2.8", transform: "rotate(-6 9.9 6.6)" }),
    svg("ellipse", { cx: "14.1", cy: "6.6", rx: "2.2", ry: "2.8", transform: "rotate(6 14.1 6.6)" }),
    svg("ellipse", { cx: "17.8", cy: "10.4", rx: "2.1", ry: "2.6", transform: "rotate(18 17.8 10.4)" }),
    svg("path", { d: "M12 11.2c-2.9 0-5.6 3.3-5.6 5.6 0 1.7 1.3 2.6 2.8 2.6 1.1 0 1.8-.5 2.8-.5s1.7.5 2.8.5c1.5 0 2.8-.9 2.8-2.6 0-2.3-2.7-5.6-5.6-5.6Z" }),
  );
}

/** Logo and name of the app, linking to the start page. */
export function brand(): HTMLElement {
  return h(
    "a",
    { class: "brand", href: "/" },
    h("span", { class: "brand__logo" }, pawMark()),
    h(
      "span",
      { class: "brand__text" },
      h("span", { class: "brand__name" }, APP_NAME),
      h("span", { class: "brand__tagline" }, "Adopción responsable"),
    ),
  );
}

export interface AuthPageOptions {
  /** Small upper-case label above the title. */
  overline: string;
  title: string;
  subtitle?: string;
  /** Large icon above the overline, from the app's own set (never an emoji). */
  icon?: IconName;
  /** The tab title; the card title when missing. */
  documentTitle?: string;
  back?: { href: string; label: string };
  content: Node[];
}

/** Layout of the access screens: header, a centred card and footer (mockups docs/ux-ui/acceso). */
export function authPage(options: AuthPageOptions): HTMLElement {
  document.title = `${options.documentTitle ?? options.title} · ${APP_NAME}`;
  return h(
    "div",
    { class: "auth-page" },
    h(
      "header",
      { class: "auth-page__header" },
      brand(),
      options.back ? h("a", { class: "back-link", href: options.back.href }, `← ${options.back.label}`) : null,
    ),
    h(
      "main",
      { class: "auth-page__main" },
      h(
        "section",
        { class: "card auth-card" },
        options.icon ? h("div", { class: "auth-card__icon" }, icon(options.icon, 28)) : null,
        h("p", { class: "overline" }, options.overline),
        h("h1", { class: "auth-card__title" }, options.title),
        options.subtitle ? h("p", { class: "auth-card__subtitle" }, options.subtitle) : null,
        ...options.content,
      ),
    ),
    // The legal links were removed (decision of 28/11/2026): no legal pages are created.
    h("footer", { class: "auth-page__footer" }, h("span", {}, `© ${String(new Date().getFullYear())} ${APP_NAME}`)),
  );
}
