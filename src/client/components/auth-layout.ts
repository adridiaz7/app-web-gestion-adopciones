import { h, svg } from "../dom.js";
import { icon, type IconName } from "./icons.js";

export const APP_NAME = "Lagun";

/**
 * 1/12/2026 · the app's logo (owner's concept, docs/ux-ui/logo): a cat from behind and a dog in
 * profile, leaning on each other. Shapes in `currentColor` (--color-mark); the cuts (the dog's ear,
 * leg and eye, the gap around the cat's tail) in --mark-cut, the colour of what is behind the mark.
 */
const shape = (d: string): SVGElement => svg("path", { d });
const cut = (d: string, width: string): SVGElement => svg("path", { d, class: "mark-cut", "stroke-width": width });

/** The full mark, for large places (the landing's hero). */
export function lagunMark(): SVGElement {
  return svg(
    "svg",
    { class: "lagun-mark", viewBox: "2 0 100 96", fill: "currentColor", "aria-hidden": "true", focusable: "false" },
    shape("M44.5 29C44.5 27.4 45.6 26.4 47.2 26.3L52.2 25.6C53.6 19.6 57.4 13.8 64 12.6C70 11.5 75.2 14.6 76.6 20C77.4 23.5 77 26.8 76 29.8C82 36 87 46 90 56C92.8 64.5 94.6 72.5 94 80C93.5 87 90 92 84 92.5L57.5 92.5C55.8 92.5 54.6 91 54.6 89L54.6 61C54.6 53 54 46.5 52 41.5C49.5 37.6 46 35.2 45 32.6C44.6 31.5 44.5 30.2 44.5 29Z"),
    shape("M13.8 17.5L13.2 5.2C13.1 3.8 14.6 3.1 15.6 4L22.6 10.3C24.3 9.9 26 9.9 27.6 10.3L34.6 4C35.6 3.1 37.1 3.8 37 5.2L36.4 17.5C37.4 22.5 36 26.5 33 28.8C39.5 39 42.5 53 41 63.5C39.6 71 33 75.5 25 75.5C16.5 75.5 9 71 7.2 63C5.2 53 9.5 39 17.2 28.8C14.2 26.5 12.8 22.5 13.8 17.5Z"),
    svg("path", { d: "M92 86C98.5 84.5 101 77 97.5 70.5", class: "mark-line", "stroke-width": "4.2" }),
    cut("M36 70.5C44 69.5 48.5 61 47.5 50", "7.4"),
    svg("path", { d: "M36 70.5C44 69.5 48.5 61 47.5 50", class: "mark-line", "stroke-width": "4" }),
    cut("M66.5 15C62 19.5 61.2 27.5 63 33C64.3 37 68 37.6 69.8 34", "2.4"),
    cut("M84 60C73.5 63.5 68.5 75 70.5 92.5", "2.4"),
    svg("circle", { cx: "58.6", cy: "21.6", r: "1.6", class: "mark-eye" }),
  );
}

/** The small mark (heads and shoulders), for 40 px and less: the brand and the favicon. */
export function lagunMarkSmall(): SVGElement {
  return svg(
    "svg",
    { class: "lagun-mark", viewBox: "0 0 48 48", fill: "currentColor", "aria-hidden": "true", focusable: "false" },
    shape("M6.6 26L6.2 12.4C6.2 11.2 7.5 10.6 8.3 11.4L13.2 16.4C14.4 16.1 15.6 16.1 16.8 16.4L21.7 11.4C22.5 10.6 23.8 11.2 23.8 12.4L23.4 26C24 30 22.6 33.2 20.4 35C22.6 38.6 23.6 42.6 23.6 47L6.4 47C6.4 42.6 7.4 38.6 9.6 35C7.4 33.2 6 30 6.6 26Z"),
    shape("M25 29.5C25 28 26 27.1 27.4 27L30.6 26.6C31.6 21.6 34.8 17.6 39.4 17.2C43.6 16.9 46.6 19.8 46.8 24.2C47 27.8 46.2 31 44.6 33.6C46.6 37.6 47.4 42.2 47.2 47L31 47C31 43.4 31.6 40.2 32.6 37.4C30.4 35.8 28 34.4 26.4 32.8C25.5 31.9 25 30.8 25 29.5Z"),
    cut("M41 19C37.6 21.4 37 27.4 38.4 31.2C39.4 33.8 42 33.8 43 31.6", "1.7"),
    svg("circle", { cx: "34.2", cy: "24.4", r: "1.15", class: "mark-eye" }),
  );
}

/** Logo and name of the app, linking to the start page. */
export function brand(): HTMLElement {
  return h(
    "a",
    { class: "brand", href: "/" },
    h("span", { class: "brand__logo" }, lagunMarkSmall()),
    h(
      "span",
      { class: "brand__text" },
      h("span", { class: "brand__name" }, APP_NAME),
      h("span", { class: "brand__tagline" }, "Adopción responsable"),
    ),
  );
}

export interface AuthPageOptions {
  title: string;
  subtitle?: string;
  /** Large icon above the title, from the app's own set (never an emoji). */
  icon?: IconName;
  /** The tab title; the card title when missing. */
  documentTitle?: string;
  back?: { href: string; label: string };
  content: Node[];
  /** 1/12/2026 (option C2): the card shares one box with the logo on an apricot half. */
  split?: boolean;
  /** What goes under the logo in that half (the shelter's checklist, what happens next). */
  aside?: Node[];
}

/**
 * 1/12/2026 (option C2, owner): one box, the logo on an apricot half and the form on the white one.
 * The half grows with the form and its content stays in view while a long form scrolls. On narrow
 * screens the logo goes and only the aside (if any) stays, above the form.
 */
function splitBox(card: HTMLElement, aside: Node[]): HTMLElement {
  return h(
    "div",
    { class: "auth-split" },
    h(
      "div",
      { class: `auth-split__side${aside.length > 0 ? " auth-split__side--with-aside" : ""}` },
      h("div", { class: "auth-split__sticky" }, h("span", { class: "auth-split__mark" }, lagunMark()), ...(aside.length > 0 ? [h("aside", { class: "auth-split__aside", "aria-label": "Antes de empezar" }, ...aside)] : [])),
    ),
    card,
  );
}

/** Layout of the access screens: header, a centred card and footer (mockups docs/ux-ui/acceso). */
export function authPage(options: AuthPageOptions): HTMLElement {
  document.title = `${options.documentTitle ?? options.title} · ${APP_NAME}`;
  const card = h(
    "section",
    { class: "card auth-card" },
    options.icon ? h("div", { class: "auth-card__icon" }, icon(options.icon, 28)) : null,
    h("h1", { class: "auth-card__title" }, options.title),
    options.subtitle ? h("p", { class: "auth-card__subtitle" }, options.subtitle) : null,
    ...options.content,
  );
  return h(
    "div",
    { class: "auth-page" },
    h(
      "header",
      { class: "auth-page__header" },
      brand(),
      options.back ? h("a", { class: "back-link", href: options.back.href }, `← ${options.back.label}`) : null,
    ),
    h("main", { class: "auth-page__main" }, options.split ? splitBox(card, options.aside ?? []) : card),
    // The legal links were removed (decision of 28/11/2026): no legal pages are created.
    h("footer", { class: "auth-page__footer" }, h("span", {}, `© ${String(new Date().getFullYear())} ${APP_NAME}`)),
  );
}
