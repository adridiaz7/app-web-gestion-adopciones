import type { SessionUser } from "../api/auth.js";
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
        { href: "/perfil/preferencias", label: "Preferencias" },
      ];
  }
}
