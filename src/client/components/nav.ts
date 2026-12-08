import type { SessionUser } from "../api/auth.js";
import type { IconName } from "../icon-names.js";
/** A section of the sidebar (no DOM here, so the role's sections can be unit-tested). */
export interface NavItem {
  href: string;
  label: string;
}

/** Sections of the sidebar for each role. Each task adds the sections of its screens. */
export function navFor(role: SessionUser["role"]): NavItem[] {
  const home: NavItem = { href: "/inicio", label: "Inicio" };
  switch (role) {
    case "ADMIN":
      return [home, { href: "/admin/protectoras", label: "Protectoras" }, { href: "/admin/incidencias", label: "Incidencias" }, { href: "/admin/cuentas", label: "Cuentas" }, { href: "/admin/catalogos", label: "Catálogos" }, { href: "/admin/actividad", label: "Actividad" }];
    case "SHELTER":
      // T-58: the shelter's start page is its inbox, so it has no separate "Solicitudes" entry.
      return [{ href: "/protectora/solicitudes", label: "Inicio" }, { href: "/protectora/mascotas", label: "Mis mascotas" }, { href: "/protectora/turnos", label: "Turnos" }, { href: "/mensajes", label: "Mensajes" }];
    case "ADOPTER":
      return [
        home,
        { href: "/descubrir", label: "Explorar" },
        { href: "/favoritos", label: "Favoritos" },
        { href: "/mensajes", label: "Mensajes" },
        { href: "/visitas", label: "Visitas" },
      ];
  }
}

/** T-56: at most this many tabs fit in the bottom bar of a 375 px phone. */
const TAB_BAR_MAX = 5;

/**
 * T-56: the sections of the bottom tab bar (phones and tablets). If they do not all fit, the bar
 * shows the first ones and a «Más» tab that holds the rest.
 */
export function tabBarFor(items: NavItem[]): { tabs: NavItem[]; more: NavItem[] } {
  if (items.length <= TAB_BAR_MAX) return { tabs: items, more: [] };
  return { tabs: items.slice(0, TAB_BAR_MAX - 1), more: items.slice(TAB_BAR_MAX - 1) };
}

/** T-47 (5): the icon of each section of the sidebar, by its address. */
const NAV_ICONS: Record<string, IconName> = {
  "/inicio": "home",
  "/descubrir": "compass",
  "/favoritos": "heart",
  "/mensajes": "chat",
  "/visitas": "calendar",
  "/protectora/solicitudes": "inbox",
  "/protectora/mascotas": "paw",
  "/protectora/turnos": "clock",
  "/admin/protectoras": "shield",
  "/admin/incidencias": "alert",
  "/admin/cuentas": "user",
  "/admin/catalogos": "list",
  "/admin/actividad": "activity",
};

export function navIconFor(href: string): IconName | null {
  return NAV_ICONS[href] ?? null;
}

/** G6: screens that belong to a section whose address does not start the same way. */
const NAV_ALIASES: [prefix: string, href: string][] = [
  ["/mascotas", "/descubrir"],
  ["/protectoras", "/descubrir"],
  ["/protectora/adoptantes", "/protectora/solicitudes"],
];

const underPrefix = (path: string, prefix: string): boolean => path === prefix || path.startsWith(`${prefix}/`);

/**
 * G6: the section of the sidebar that `path` belongs to, by prefix (whole segments): the longest
 * matching section wins, then the aliases. Null if the screen is outside the sidebar.
 */
export function activeNavHref(items: NavItem[], path: string): string | null {
  const direct = items
    .map((item) => item.href)
    .filter((href) => underPrefix(path, href))
    .sort((a, b) => b.length - a.length)[0];
  if (direct) return direct;
  const alias = NAV_ALIASES.find(([prefix, href]) => underPrefix(path, prefix) && items.some((item) => item.href === href));
  return alias ? alias[1] : null;
}
