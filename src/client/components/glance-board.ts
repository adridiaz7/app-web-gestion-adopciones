import { h } from "../dom.js";
import { icon, type IconName } from "./icons.js";

export interface GlanceTile {
  icon: IconName;
  count: number;
  label: string;
  hint: string;
  /** Where the counter leads; at zero it is not a link. */
  href: string;
  /** RN-94 and the like: something due soon, in warning and with its clock (never colour alone). */
  urgent?: boolean;
}

/**
 * T-47 (30/11/2026): what is pending at a glance, as counters; shared by the shelter's inbox and
 * the adopter's home. Each counter leads to its place; at zero it stays, dimmed, and is not a link.
 */
export function glanceBoard(tiles: GlanceTile[], label: string): HTMLElement {
  return h(
    "ul",
    { class: "inbox-board", "aria-label": label },
    ...tiles.map((tile) => {
      const body = [
        // 1/12/2026: the count sits before its label, so the tile reads as one phrase ("1 cosa por hacer").
        h("span", { class: "inbox-tile__count" }, String(tile.count)),
        h("span", { class: "inbox-tile__label" }, tile.label),
        h("span", { class: "inbox-tile__icon" }, icon(tile.icon, 18)),
        h("span", { class: `inbox-tile__hint${tile.urgent ? " inbox-tile__hint--urgent" : ""}` }, tile.urgent ? icon("clock", 14) : null, tile.hint),
      ];
      return h(
        "li",
        {},
        tile.count === 0
          ? h("div", { class: "inbox-tile inbox-tile--done" }, ...body)
          : h("a", { class: `inbox-tile${tile.urgent ? " inbox-tile--urgent" : ""}`, href: tile.href }, ...body),
      );
    }),
  );
}
