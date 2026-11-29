import { logout, type SessionUser } from "../api/auth.js";
import { h } from "../dom.js";
import { navigate } from "../router.js";
import { brand } from "./auth-layout.js";
import { notificationBell } from "./notification-bell.js";
import { icon } from "./icons.js";
import { activeNavHref, navIconFor, type NavItem } from "./nav.js";
import { profileCard } from "./profile-card.js";

const ROLE_LABELS: Record<SessionUser["role"], string> = {
  ADOPTER: "Adoptante",
  SHELTER: "Protectora",
  ADMIN: "Administración",
};

/**
 * Layout of the logged-in area: sidebar with the brand, the sections of the role and the
 * account, and the content on the right. Each task adds its sections to `nav`.
 */
export function appLayout(user: SessionUser, nav: NavItem[], content: Node[]): HTMLElement {
  // G6: the section is marked by prefix (/mascotas/7 belongs to Explorar).
  const current = activeNavHref(nav, window.location.pathname);
  const logoutButton = h("button", { type: "button", class: "button button--secondary button--small" }, "Cerrar sesión");
  logoutButton.addEventListener("click", () => {
    logoutButton.disabled = true;
    logout()
      .catch(() => undefined)
      .finally(() => {
        navigate("/iniciar-sesion", { replace: true });
      });
  });

  return h(
    "div",
    { class: "app-layout" },
    h(
      "aside",
      { class: "sidebar" },
      brand(),
      profileCard(user),
      h(
        "nav",
        { class: "sidebar__nav", "aria-label": "Secciones" },
        ...nav.map((item) => {
          const name = navIconFor(item.href);
          return h(
            "a",
            { class: "sidebar__link", href: item.href, "aria-current": item.href === current ? "page" : undefined },
            name ? icon(name) : null,
            h("span", {}, item.label),
          );
        }),
      ),
      h(
        "div",
        { class: "sidebar__account" },
        h("p", { class: "sidebar__email" }, user.email),
        h("p", { class: "sidebar__role" }, ROLE_LABELS[user.role]),
        logoutButton,
      ),
    ),
    h("main", { class: "app-layout__main" }, h("div", { class: "app-layout__topbar" }, notificationBell(user)), ...content),
  );
}
