import { h } from "../dom.js";

export type PetsTab = "pets" | "adoptions";

/** T-64: "Mis mascotas" in two tabs, the pets and the history of their adoptions; each has its own address. */
export function petsTabs(current: PetsTab): HTMLElement {
  const tab = (key: PetsTab, href: string, label: string): HTMLElement =>
    h("a", { class: "tabs__tab", href, "aria-current": key === current ? "page" : undefined }, label);
  return h(
    "nav",
    { class: "tabs", "aria-label": "Secciones de Mis mascotas" },
    tab("pets", "/protectora/mascotas", "Mascotas"),
    tab("adoptions", "/protectora/mascotas/adopciones", "Adopciones"),
  );
}
