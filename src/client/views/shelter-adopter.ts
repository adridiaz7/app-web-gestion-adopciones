import type { ShelterAdopterResponse } from "../../shared/api.js";
import { currentUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { getShelterAdopter } from "../api/visits.js";
import { adopterBlockSection } from "../components/adopter-block.js";
import { adopterNotesSection } from "../components/adopter-notes.js";
import { appLayout } from "../components/app-layout.js";
import { emptyState } from "../components/empty-state.js";
import { icon } from "../components/icons.js";
import { navFor } from "../components/nav.js";
import { notice } from "../components/notice.js";
import { h, mount } from "../dom.js";
import { madridTime } from "../madrid-time.js";
import { navigate, type RouteParams } from "../router.js";
import { householdList } from "./shelter-candidates.js";
import { VISIT_STATUS_LABELS } from "./visits.js";
import { statusBadge } from "../components/status-badge.js";

const DAY = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "short", day: "numeric", month: "short", year: "numeric" });

function history(visits: ShelterAdopterResponse["adopter"]["visits"]): HTMLElement {
  if (visits.length === 0) {
    return emptyState({ compact: true, illustration: "calendar", title: "Sin visitas", text: "Este adoptante todavía no tiene visitas con tu protectora." });
  }
  return h(
    "div",
    { class: "visit-list" },
    ...visits.map((visit) =>
      h(
        "article",
        { class: "card adopter-visit" },
        h("strong", {}, visit.petName),
        h("span", {}, DAY.format(new Date(visit.startsAt)), h("span", { class: "muted" }, ` · ${madridTime(visit.startsAt)} – ${madridTime(visit.endsAt)}`)),
        statusBadge("visit", visit.status, VISIT_STATUS_LABELS[visit.status]),
      ),
    ),
  );
}

/** "Volver" goes back to where the shelter came from (inbox, candidates, chat); the inbox otherwise. */
function backLink(): HTMLElement {
  const link = h("a", { class: "back-link", href: "/protectora/solicitudes" }, "← Volver");
  link.addEventListener("click", (event) => {
    if (window.history.length > 1) {
      event.preventDefault();
      window.history.back();
    }
  });
  return link;
}

/** CU-22, RN-27, RN-29 · /protectora/adoptantes/:id: an adopter's data and their history with this shelter. */
export async function renderShelterAdopter(root: HTMLElement, params: RouteParams): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  if (user.role !== "SHELTER") {
    navigate("/inicio", { replace: true });
    return;
  }

  let title = "Adoptante";
  let body: Node[];
  try {
    const { adopter } = await getShelterAdopter(Number(params["id"]));
    title = adopter.name;
    document.title = `${adopter.name} · Lagun`;
    // Flow 6: no-shows only show when there is one, and then as an error with its icon.
    const noShows =
      adopter.noShows > 0
        ? h(
            "p",
            { class: "badge badge--error badge--icon adopter-noshows" },
            icon("alert", 14),
            adopter.noShows === 1 ? "1 visita no asistida" : `${String(adopter.noShows)} visitas no asistidas`,
          )
        : null;
    body = [
      h("p", { class: "page-lead" }, adopter.provinceName),
      // Flow 6: two columns, the relation with this shelter on the left and the home on the right.
      h(
        "div",
        { class: "adopter-layout" },
        h(
          "div",
          { class: "adopter-layout__main" },
          h("h2", { class: "adopter-layout__title" }, "Con tu protectora"),
          noShows,
          history(adopter.visits),
          adopterNotesSection(adopter.id),
        ),
        h(
          "aside",
          { class: "adopter-layout__side" },
          h("section", { class: "card candidate" }, h("h2", { class: "adopter-layout__title" }, "Su hogar"), householdList(adopter.household)),
          h("a", { class: "button button--secondary button--icon", href: "/mensajes" }, icon("chat", 18), "Abrir chat"),
        ),
      ),
      // Flow 6: "if something goes wrong", quiet, at the foot.
      h(
        "section",
        { class: "adopter-trouble", "aria-labelledby": "adopter-trouble-title" },
        h("h2", { class: "adopter-trouble__title", id: "adopter-trouble-title" }, "Si algo va mal"),
        adopterBlockSection(adopter.id, adopter.name),
        h("a", { class: "page-foot__link", href: `/incidencias/nueva?usuario=${String(adopter.id)}` }, "Abrir una incidencia sobre este adoptante"),
      ),
    ];
  } catch (error) {
    body = [notice("error", error instanceof ApiError ? error.message : "No se ha podido cargar el adoptante.")];
  }

  mount(root, appLayout(user, navFor(user.role), [backLink(), h("h1", { class: "display" }, title), ...body]));
}
