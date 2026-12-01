import type { AgendaDay } from "../agenda.js";
import { h } from "../dom.js";

/**
 * T-47 (homes as an agenda, option B, 1/12/2026): the narrow column of both homes. Each day is a
 * small date block (weekday, number, month) with its entries beside it; under the days, whatever
 * the page adds (`footer`). The column says something even when nothing has a date (`empty`).
 */
export function agendaColumn<T extends { at: string }>(options: {
  title: string;
  label: string;
  days: AgendaDay<T>[];
  entry: (item: T) => HTMLElement;
  empty: string;
  footer?: Node[];
}): HTMLElement {
  const days =
    options.days.length === 0
      ? h("p", { class: "agenda__empty" }, options.empty)
      : h(
          "ol",
          { class: "agenda__days" },
          ...options.days.map((day) =>
            h(
              "li",
              { class: "agenda__day" },
              // Review of 1/12/2026: the visible text is what screen readers read ("mié 2 dic").
              h(
                "time",
                { class: "agenda__date", datetime: day.date },
                h("span", { class: "agenda__weekday" }, day.weekday),
                h("span", { class: "agenda__number" }, ` ${day.day} `),
                h("span", { class: "agenda__month" }, day.month),
              ),
              h("ul", { class: "agenda__entries" }, ...day.entries.map((item) => h("li", {}, options.entry(item)))),
            ),
          ),
        );
  return h("aside", { class: "card agenda", "aria-label": options.label }, h("h2", { class: "agenda__title" }, options.title), days, ...(options.footer ?? []));
}

/** One line of the column's foot: an icon, what it is and how it stands, as a link. */
export function agendaLink(iconNode: Node, label: string, value: string, href: string): HTMLElement {
  return h("a", { class: "agenda__link", href }, iconNode, h("span", { class: "agenda__link-label" }, label), h("span", { class: "agenda__link-value" }, value));
}
