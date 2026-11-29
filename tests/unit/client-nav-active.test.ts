import { describe, expect, it } from "vitest";
import { activeNavHref, navFor, navIconFor } from "../../src/client/components/nav.js";
import { notificationIcon } from "../../src/client/notification-icon.js";

describe("T-47 G6 activeNavHref", () => {
  const adopter = navFor("ADOPTER");
  const shelter = navFor("SHELTER");
  const admin = navFor("ADMIN");

  it("G6: an exact match marks its section", () => {
    expect(activeNavHref(adopter, "/inicio")).toBe("/inicio");
    expect(activeNavHref(adopter, "/favoritos")).toBe("/favoritos");
  });

  it("G6: /descubrir, /mascotas and /protectoras… mark Explorar for the adopter", () => {
    expect(activeNavHref(adopter, "/descubrir")).toBe("/descubrir");
    expect(activeNavHref(adopter, "/mascotas")).toBe("/descubrir");
    expect(activeNavHref(adopter, "/mascotas/12")).toBe("/descubrir");
    expect(activeNavHref(adopter, "/mascotas/12/adoptar")).toBe("/descubrir");
    expect(activeNavHref(adopter, "/protectoras")).toBe("/descubrir");
    expect(activeNavHref(adopter, "/protectoras/3")).toBe("/descubrir");
  });

  it("G6: a sub-route marks the section of its prefix", () => {
    expect(activeNavHref(shelter, "/protectora/mascotas/7/candidatos")).toBe("/protectora/mascotas");
    expect(activeNavHref(shelter, "/protectora/mascotas/nueva")).toBe("/protectora/mascotas");
    expect(activeNavHref(admin, "/admin/protectoras")).toBe("/admin/protectoras");
  });

  it("G6: a prefix only matches whole path segments", () => {
    expect(activeNavHref(adopter, "/favoritosx")).toBeNull();
    expect(activeNavHref(shelter, "/protectoras")).toBeNull();
  });

  it("G6: a route outside the sidebar marks nothing", () => {
    expect(activeNavHref(adopter, "/notificaciones")).toBeNull();
    expect(activeNavHref(adopter, "/perfil")).toBeNull();
  });

  it("G6: the shelter's adopter profile belongs to its inbox", () => {
    expect(activeNavHref(shelter, "/protectora/adoptantes/4")).toBe("/protectora/solicitudes");
  });
});

describe("T-47 (5) sidebar icons", () => {
  it("T-47(5): compass for Explorar, heart for Favoritos and calendar for Visitas", () => {
    expect(navIconFor("/descubrir")).toBe("compass");
    expect(navIconFor("/favoritos")).toBe("heart");
    expect(navIconFor("/visitas")).toBe("calendar");
    expect(navIconFor("/mensajes")).toBe("chat");
  });

  it("T-47(5): every section of every role has its own icon", () => {
    for (const role of ["ADOPTER", "SHELTER", "ADMIN"] as const) {
      for (const item of navFor(role)) expect(navIconFor(item.href), item.href).not.toBeNull();
    }
  });
});

describe("T-47 notificationIcon", () => {
  it("T-47 flujo 4: visit notifications carry a calendar", () => {
    expect(notificationIcon("VISIT_CONFIRMED")).toBe("calendar");
    expect(notificationIcon("VISIT_CANCELLED_BY_ADOPTER")).toBe("calendar");
  });

  it("T-47 flujo 4: adoption notifications carry a document", () => {
    expect(notificationIcon("ADOPTION_APPROVED")).toBe("document");
    expect(notificationIcon("ADOPTION_VOIDED_NO_SHOW")).toBe("document");
  });

  it("T-47 flujo 4: reminders carry a clock", () => {
    expect(notificationIcon("VISIT_REMINDER")).toBe("clock");
    expect(notificationIcon("ADOPTION_PENDING_REMINDER")).toBe("clock");
    expect(notificationIcon("HANDOVER_REMINDER")).toBe("clock");
    expect(notificationIcon("ADOPTION_OVERDUE")).toBe("clock");
  });

  it("T-47 flujo 4: favourites, new pets, blocks and incidents have their own icon", () => {
    expect(notificationIcon("FAVORITE_STATUS_CHANGED")).toBe("heart");
    expect(notificationIcon("NEW_COMPATIBLE_PET")).toBe("paw");
    expect(notificationIcon("PET_AVAILABLE_AGAIN")).toBe("paw");
    expect(notificationIcon("ADOPTER_BLOCKED")).toBe("shield");
    expect(notificationIcon("BLOCK_LIFTED")).toBe("shield");
    expect(notificationIcon("INCIDENT_RESOLVED")).toBe("alert");
  });

  it("T-47 flujo 4: an unknown type falls back to the bell", () => {
    expect(notificationIcon("SOMETHING_NEW")).toBe("bell");
  });
});
