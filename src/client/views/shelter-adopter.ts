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

const REQUEST_DAY = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "long" });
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
  let lead: (Node | null)[] = [];
  let chat: Node | null = null;
  try {
    const { adopter, pendingAdoptions, conversationId } = await getShelterAdopter(Number(params["id"]));
    title = adopter.name;
    chat = h("a", { class: "button button--secondary button--icon", href: conversationId === null ? "/mensajes" : `/mensajes?c=${String(conversationId)}` }, icon("chat", 18), "Abrir chat");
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
    // 08/12/2026 (option A): what the shelter has to decide comes first: their adoption requests.
    const requests =
      pendingAdoptions.length === 0
        ? null
        : h(
            "section",
            { class: "card adopter-request", "aria-label": "Solicitudes de adopción" },
            ...pendingAdoptions.map((request, index) =>
              h(
                "div",
                { class: "adopter-request__row" },
                h("span", { class: "adopter-request__icon" }, icon("document", 20)),
                h(
                  "div",
                  { class: "adopter-request__text" },
                  h("p", { class: "adopter-request__title" }, `Ha pedido adoptar a ${request.petName}`),
                  h("p", { class: "muted" }, `Solicitud del ${REQUEST_DAY.format(new Date(request.requestedAt))}`),
                ),
                h(
                  "a",
                  { class: `button ${index === 0 ? "button--primary" : "button--secondary"}`, href: `/protectora/mascotas/${String(request.petId)}/candidatos` },
                  "Comparar candidatos",
                ),
              ),
            ),
          );
    // Flow 6, 08/12/2026: blocking is folded away; it opens by itself when the adopter is blocked.
    const trouble = h("details", { class: "adopter-trouble__fold" }, h("summary", { class: "adopter-trouble__summary" }, "Bloquear a este adoptante…"));
    trouble.append(
      adopterBlockSection(adopter.id, adopter.name, (blocked) => {
        if (blocked) trouble.open = true;
      }),
    );
    lead = [h("p", { class: "page-lead" }, adopter.provinceName), requests];
    body = [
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
          adopterNotesSection(adopter.id, pendingAdoptions.length > 0),
        ),
        h(
          "aside",
          { class: "adopter-layout__side" },
          h("section", { class: "card candidate" }, h("h2", { class: "adopter-layout__title" }, "Su hogar"), householdList(adopter.household)),
        ),
      ),
      // Flow 6: "if something goes wrong", quiet, at the foot.
      h(
        "section",
        { class: "adopter-trouble", "aria-labelledby": "adopter-trouble-title" },
        h("h2", { class: "adopter-trouble__title", id: "adopter-trouble-title" }, "Si algo va mal"),
        trouble,
        h("a", { class: "page-foot__link", href: `/incidencias/nueva?usuario=${String(adopter.id)}` }, "Abrir una incidencia sobre este adoptante"),
      ),
    ];
  } catch (error) {
    body = [notice("error", error instanceof ApiError ? error.message : "No se ha podido cargar el adoptante.")];
  }

  // 08/12/2026: the chat beside the name, as the page's first way to reach the adopter.
  mount(root, appLayout(user, navFor(user.role), [backLink(), h("div", { class: "page-title" }, h("h1", { class: "display" }, title), chat), ...lead.filter((node): node is Node => node !== null), ...body]));
}
