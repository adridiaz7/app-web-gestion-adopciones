import { h } from "../dom.js";

export type ProfileTab = "data" | "preferences" | "account";

/**
 * T-47 (decision of 28/11/2026, mockup app-adoptante/13; three tabs agreed on 30/11/2026): the
 * adopter's profile in three tabs. "Mis datos" keeps personal data and the household in one form,
 * so nothing changes in how they are saved. Each tab has its own address.
 */
export function profileTabs(current: ProfileTab, shelter = false): HTMLElement {
  const tab = (key: ProfileTab, href: string, label: string): HTMLElement =>
    h("a", { class: "tabs__tab", href, "aria-current": key === current ? "page" : undefined }, label);
  return h(
    "nav",
    { class: "tabs profile-tabs", "aria-label": "Secciones de tu perfil" },
    // 30/11/2026: the shelter's profile gets the same tabs, without preferences.
    ...(shelter
      ? [tab("data", "/perfil", "Datos de la protectora"), tab("account", "/perfil/cuenta", "Cuenta")]
      : [tab("data", "/perfil", "Mis datos"), tab("preferences", "/perfil/preferencias", "Preferencias"), tab("account", "/perfil/cuenta", "Cuenta")]),
  );
}

/** The header shared by the tabs: the same title, so the user knows where they are. */
export function profileHeader(current: ProfileTab, shelter = false): Node[] {
  return [
    h("h1", { class: "display" }, "Mi perfil"),
    h("p", { class: "page-lead" }, shelter ? "Lo que ven los adoptantes de tu protectora y el acceso a tu cuenta." : "Tus datos, la mascota que buscas y el acceso a tu cuenta."),
    profileTabs(current, shelter),
  ];
}
