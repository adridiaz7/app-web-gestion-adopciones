import { logout, type SessionUser } from "../api/auth.js";
import { h } from "../dom.js";
import { navigate } from "../router.js";
import { brand } from "./auth-layout.js";
import { notificationBell } from "./notification-bell.js";
import { icon } from "./icons.js";
import { activeNavHref, navIconFor, tabBarFor, type NavItem } from "./nav.js";
import { profileAvatar, profileCard } from "./profile-card.js";

const ROLE_LABELS: Record<SessionUser["role"], string> = {
  ADOPTER: "Adoptante",
  SHELTER: "Protectora",
  ADMIN: "Administración",
};

/** "Cerrar sesión", in the sidebar and in the account menu of the top bar. */
function logoutButton(): HTMLButtonElement {
  const button = h("button", { type: "button", class: "button button--secondary button--small" }, "Cerrar sesión");
  button.addEventListener("click", () => {
    button.disabled = true;
    logout()
      .catch(() => undefined)
      .finally(() => {
        navigate("/iniciar-sesion", { replace: true });
      });
  });
  return button;
}

/** The email, the role and "Cerrar sesión", at the foot of the sidebar and of the account menu. */
function accountBlock(user: SessionUser): HTMLElement {
  return h(
    "div",
    { class: "sidebar__account" },
    h("p", { class: "sidebar__email" }, user.email),
    h("p", { class: "sidebar__role" }, ROLE_LABELS[user.role]),
    logoutButton(),
  );
}

/** One section as a link with its icon (sidebar and «Más» sheet). */
function navLink(item: NavItem, current: string | null, className: string): HTMLElement {
  const name = navIconFor(item.href);
  return h(
    "a",
    { class: className, href: item.href, "aria-current": item.href === current ? "page" : undefined },
    name ? icon(name) : null,
    h("span", {}, item.label),
  );
}

/**
 * T-56 · phones and tablets: the button with the account's initial (or the shelter's logo) at the
 * right of the top bar. It opens a menu with the profile, the email and "Cerrar sesión".
 */
function accountMenu(user: SessionUser): HTMLElement[] {
  const avatar = user.role === "ADMIN" ? h("span", { class: "account-button__avatar", "aria-hidden": "true" }, icon("user")) : profileAvatar(user, "account-button__avatar");
  const button = h("button", { type: "button", class: "account-button", popovertarget: "account-menu", "aria-label": "Tu cuenta" }, avatar);
  const menu = h("div", { id: "account-menu", class: "account-menu", popover: "auto" }, profileCard(user), accountBlock(user));
  return [button, menu];
}

/**
 * T-56 · phones and tablets: the sections in a bar at the bottom of the screen, one tap away. If
 * they do not all fit, «Más» opens a sheet with the rest.
 */
function tabBar(nav: NavItem[], current: string | null): HTMLElement[] {
  const { tabs, more } = tabBarFor(nav);
  const tab = (content: SVGElement | null, label: string): Node[] => [h("span", { class: "tabbar__icon" }, content), h("span", { class: "tabbar__label" }, label)];
  const links = tabs.map((item) => {
    const name = navIconFor(item.href);
    return h("a", { class: "tabbar__link", href: item.href, "aria-current": item.href === current ? "page" : undefined }, ...tab(name ? icon(name) : null, item.label));
  });
  if (more.length === 0) return [h("nav", { class: "tabbar", "aria-label": "Secciones" }, ...links)];
  const moreActive = more.some((item) => item.href === current);
  const moreButton = h(
    "button",
    { type: "button", class: "tabbar__link", popovertarget: "tabbar-more", "aria-current": moreActive ? "page" : undefined },
    ...tab(icon("more"), "Más"),
  );
  const sheet = h(
    "div",
    { id: "tabbar-more", class: "sheet", popover: "auto" },
    h("nav", { class: "sidebar__nav", "aria-label": "Más secciones" }, ...more.map((item) => navLink(item, current, "sidebar__link"))),
  );
  return [h("nav", { class: "tabbar", "aria-label": "Secciones" }, ...links, moreButton), sheet];
}

/**
 * Layout of the logged-in area: sidebar with the brand, the sections of the role and the
 * account, and the content on the right. Each task adds its sections to `nav`. On phones and
 * tablets (T-56) the sidebar gives way to a top bar (brand, bell, account) and a bottom tab bar.
 */
export function appLayout(user: SessionUser, nav: NavItem[], content: Node[]): HTMLElement {
  // G6: the section is marked by prefix (/mascotas/7 belongs to Explorar).
  const current = activeNavHref(nav, window.location.pathname);
  return h(
    "div",
    { class: "app-layout" },
    h(
      "aside",
      { class: "sidebar" },
      brand(),
      profileCard(user),
      h("nav", { class: "sidebar__nav", "aria-label": "Secciones" }, ...nav.map((item) => navLink(item, current, "sidebar__link"))),
      accountBlock(user),
    ),
    h(
      "main",
      { class: "app-layout__main" },
      h("div", { class: "app-layout__topbar" }, h("div", { class: "app-layout__brand" }, brand()), notificationBell(user), ...accountMenu(user)),
      ...content,
    ),
    ...tabBar(nav, current),
  );
}
