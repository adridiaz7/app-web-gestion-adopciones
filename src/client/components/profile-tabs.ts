import { h } from "../dom.js";

export type ProfileTab = "data" | "preferences" | "account";

/**
 * T-47 (decision of 28/11/2026, mockup app-adoptante/13; three tabs agreed on 30/11/2026): the
 * adopter's profile in three tabs. "Mis datos" keeps personal data and the household in one form,
 * so nothing changes in how they are saved. Each tab has its own address.
 */
export function profileTabs(current: ProfileTab): HTMLElement {
  const tab = (key: ProfileTab, href: string, label: string): HTMLElement =>
    h("a", { class: "tabs__tab", href, "aria-current": key === current ? "page" : undefined }, label);
  return h(
    "nav",
    { class: "tabs profile-tabs", "aria-label": "Secciones de tu perfil" },
    tab("data", "/perfil", "Mis datos"),
    tab("preferences", "/perfil/preferencias", "Preferencias"),
    tab("account", "/perfil/cuenta", "Cuenta"),
  );
}

/** The header shared by the three tabs: the same title, so the adopter knows where they are. */
export function profileHeader(current: ProfileTab): Node[] {
  return [
    h("h1", { class: "display" }, "Mi perfil"),
    h("p", { class: "page-lead" }, "Tus datos, la mascota que buscas y el acceso a tu cuenta."),
    profileTabs(current),
  ];
}
