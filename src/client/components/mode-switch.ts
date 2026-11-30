import { h } from "../dom.js";
import { icon } from "./icons.js";

/**
 * T-47 (mockups app-adoptante/01 and 02, decision of 30/11/2026): the adopter switches between
 * discover mode (CU-10, one pet at a time) and the search gallery (CU-09) with a pill fixed at the
 * bottom of the screen. It stays in view while the gallery scrolls. Both modes belong to the
 * "Mascotas" tab, so they are two links, the current one marked; apricot veil, not the orange of
 * the main action (one orange per screen).
 */
export function modeSwitch(current: "discover" | "search"): HTMLElement {
  const option = (mode: "discover" | "search", href: string, iconName: "heart" | "search", label: string): HTMLElement =>
    h(
      "a",
      // Icon only (decision of 30/11/2026): the name stays for screen readers and as a tooltip.
      { class: "mode-switch__option", href, "aria-current": mode === current ? "page" : undefined, "aria-label": label, title: label },
      icon(iconName, 20),
    );
  return h(
    "nav",
    { class: "mode-switch", "aria-label": "Cómo explorar las mascotas" },
    option("discover", "/descubrir", "heart", "Descubrir"),
    option("search", "/mascotas", "search", "Buscador"),
  );
}
