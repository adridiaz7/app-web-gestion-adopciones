import { describe, expect, it } from "vitest";
import { navFor, tabBarFor } from "../../src/client/components/nav.js";

const hrefs = (items: { href: string }[]): string[] => items.map((item) => item.href);

describe("T-56 tabBarFor (bottom tab bar on phones and tablets)", () => {
  it("RN-213: the adopter's five sections all fit in the bar, with nothing under «Más»", () => {
    const bar = tabBarFor(navFor("ADOPTER"));
    expect(hrefs(bar.tabs)).toEqual(["/inicio", "/descubrir", "/favoritos", "/mensajes", "/visitas"]);
    expect(bar.more).toEqual([]);
  });

  it("RN-213: the shelter's four sections all fit in the bar", () => {
    const bar = tabBarFor(navFor("SHELTER"));
    expect(hrefs(bar.tabs)).toEqual(["/protectora/solicitudes", "/protectora/mascotas", "/protectora/turnos", "/mensajes"]);
    expect(bar.more).toEqual([]);
  });

  it("RN-213: with more than five sections, the bar shows the first four and the rest go under «Más»", () => {
    const bar = tabBarFor(navFor("ADMIN"));
    expect(hrefs(bar.tabs)).toEqual(["/inicio", "/admin/protectoras", "/admin/incidencias", "/admin/cuentas"]);
    expect(hrefs(bar.more)).toEqual(["/admin/catalogos", "/admin/actividad"]);
  });

  it("RN-213: no section is lost between the bar and «Más»", () => {
    for (const role of ["ADOPTER", "SHELTER", "ADMIN"] as const) {
      const nav = navFor(role);
      const bar = tabBarFor(nav);
      expect([...hrefs(bar.tabs), ...hrefs(bar.more)]).toEqual(hrefs(nav));
    }
  });
});
