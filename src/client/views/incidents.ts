import type { AdminIncident, IncidentReason } from "../../shared/api.js";
import { currentUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { changeIncidentStatus, correctAttendance, listIncidents, openIncident } from "../api/incidents.js";
import { appLayout } from "../components/app-layout.js";
import { onSubmit, selectField, submitButton, textValue } from "../components/form.js";
import { navFor } from "../components/nav.js";
import { notice } from "../components/notice.js";
import { h, mount, queryParam } from "../dom.js";
import { navigate } from "../router.js";
import { ADOPTION_STATUS_LABELS, VISIT_STATUS_LABELS } from "./visits.js";

/** RN-167 */
const REASONS: Record<IncidentReason, string> = {
  WRONG_ATTENDANCE: "Asistencia mal registrada",
  INAPPROPRIATE_BEHAVIOUR: "Comportamiento inadecuado",
  FALSE_INFORMATION: "Información falsa",
  INAPPROPRIATE_CONTENT: "Contenido inapropiado",
  UNFAIR_BLOCK: "Bloqueo injusto",
  OTHER: "Otro",
};

const ROLES: Record<AdminIncident["reporterRole"], string> = { ADOPTER: "adoptante", SHELTER: "protectora", ADMIN: "administración" };

const isReason = (value: string): value is IncidentReason => value in REASONS;
const positive = (value: string | null): number | null => (value && Number(value) > 0 ? Number(value) : null);

/**
 * CU-36 · /incidencias/nueva?usuario=…[&visita=…|&adopcion=…]: an adopter or a shelter
 * reports the other side to the administrator. The other side is not told (RN-170).
 */
export async function renderNewIncident(root: HTMLElement): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  if (user.role === "ADMIN") {
    navigate("/inicio", { replace: true });
    return;
  }

  const reportedId = positive(queryParam("usuario"));
  const visitId = positive(queryParam("visita"));
  const adoptionId = positive(queryParam("adopcion"));
  // Flow 5: the visible limit, the error tied to the field, and the button with its natural width.
  const area = h("textarea", {
    id: "field-description",
    name: "description",
    rows: "6",
    maxlength: "5000",
    required: true,
    "aria-describedby": "field-description-count field-description-error",
  });
  const counter = h("span", { class: "field__counter", id: "field-description-count" }, "0 / 5000");
  area.addEventListener("input", () => {
    counter.textContent = `${String(area.value.length)} / 5000`;
  });
  const reasonField = selectField(
    "reason",
    "Motivo",
    Object.entries(REASONS).map(([value, label]) => ({ value, label })),
  );
  // Flow 5: the reason comes chosen from where the incident starts ("Reclamar la ausencia").
  const reasonSelect = reasonField.querySelector("select");
  if (reasonSelect && visitId) reasonSelect.value = "WRONG_ATTENDANCE";
  const send = submitButton("Enviar la incidencia", "Enviando…");
  send.classList.remove("button--block");
  const back = h("a", { class: "link", href: "/inicio" }, "Cancelar");
  back.addEventListener("click", (event) => {
    if (window.history.length > 1) {
      event.preventDefault();
      window.history.back();
    }
  });
  const form = h(
    "form",
    { class: "form card incident-form" },
    reasonField,
    h(
      "div",
      { class: "field", "data-field": "description" },
      h("div", { class: "field__label-row" }, h("label", { for: "field-description" }, "Explica qué ha pasado"), counter),
      area,
      h("p", { class: "field__error", id: "field-description-error" }),
    ),
    h("p", { class: "form__note" }, "La revisa el equipo de Lagun. Te avisaremos cuando la resuelva."),
    h("div", { class: "form__submit-row" }, send, back),
  );
  onSubmit(form, async () => {
    const reason = textValue(form, "reason");
    if (!isReason(reason)) throw new ApiError(400, "Elige el motivo de la incidencia.", { reason: "Elige el motivo de la incidencia." });
    await openIncident({ reportedId: reportedId ?? 0, reason, description: textValue(form, "description"), visitId, adoptionId });
    form.replaceWith(notice("success", "Incidencia enviada.", "El administrador la revisará y te avisaremos cuando la resuelva."));
  });

  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("h1", { class: "display" }, "Abrir una incidencia"),
      h("p", { class: "muted" }, "Cuéntale al administrador el problema. La otra parte no recibe ningún aviso."),
      reportedId
        ? form
        : h(
            "div",
            {},
            notice("error", "Falta indicar a quién se refiere la incidencia.", "Ábrela desde la ficha de la protectora, tu visita o el perfil del adoptante."),
            h("a", { class: "button button--secondary", href: "/inicio" }, "Volver al inicio"),
          ),
    ]),
  );
}

const TABS: { status: AdminIncident["status"]; label: string }[] = [
  { status: "OPEN", label: "Abiertas" },
  { status: "IN_REVIEW", label: "En revisión" },
  { status: "RESOLVED", label: "Resueltas" },
  { status: "DISMISSED", label: "Descartadas" },
];
const dateFormat = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: "Europe/Madrid" });

function incidentCard(incident: AdminIncident, reload: (message: HTMLElement) => void): HTMLElement {
  const fail = (error: unknown): void => {
    reload(notice("error", error instanceof ApiError ? error.message : "No se ha podido completar la acción."));
  };
  const actions: Node[] = [];
  if (incident.status === "OPEN") {
    const review = h("button", { type: "button", class: "button button--secondary button--small" }, "Pasar a revisión");
    review.addEventListener("click", () => {
      changeIncidentStatus(incident.id, { status: "IN_REVIEW" })
        .then(() => {
          reload(notice("success", "La incidencia está en revisión."));
        })
        .catch(fail);
    });
    actions.push(review);
  }
  if (incident.status === "OPEN" || incident.status === "IN_REVIEW") {
    if (incident.reason === "WRONG_ATTENDANCE" && incident.visitId !== null) {
      const visitId = incident.visitId;
      const fix = h("button", { type: "button", class: "button button--secondary button--small" }, "Corregir la asistencia a realizada");
      fix.addEventListener("click", () => {
        correctAttendance(visitId)
          .then(() => {
            reload(notice("success", "Hecho: la visita vuelve a contar como realizada."));
          })
          .catch(fail);
      });
      actions.push(fix);
    }
    const close = h(
      "form",
      { class: "form reason-form" },
      h("div", { class: "field", "data-field": "resolution" }, h("label", {}, "Resolución", h("textarea", { name: "resolution", rows: "3", maxlength: "5000" })), h("p", { class: "field__error" })),
      h(
        "div",
        { class: "button-row" },
        h("button", { type: "submit", name: "close", value: "RESOLVED", class: "button button--primary button--small" }, "Resolver"),
        h("button", { type: "submit", name: "close", value: "DISMISSED", class: "button button--secondary button--small" }, "Descartar"),
      ),
    );
    let closeAs: "RESOLVED" | "DISMISSED" = "RESOLVED";
    close.addEventListener("click", (event) => {
      const target = event.target;
      if (target instanceof HTMLButtonElement && target.value === "DISMISSED") closeAs = "DISMISSED";
      else if (target instanceof HTMLButtonElement) closeAs = "RESOLVED";
    });
    onSubmit(close, async () => {
      await changeIncidentStatus(incident.id, { status: closeAs, resolution: textValue(close, "resolution") });
      reload(notice("success", closeAs === "RESOLVED" ? "Incidencia resuelta." : "Incidencia descartada."));
    });
    actions.push(close);
  }

  const party = (name: string, role: AdminIncident["reporterRole"]) => `${name} (${ROLES[role]})`;
  const context = incident.context;
  const statusLabels: Record<string, string> = context?.kind === "VISIT" ? VISIT_STATUS_LABELS : ADOPTION_STATUS_LABELS;
  const link = context
    ? `${context.kind === "VISIT" ? "Visita" : "Solicitud de adopción"} de ${context.petName}, ${dateFormat.format(new Date(context.date))} · ${
        statusLabels[context.status] ?? context.status
      }`
    : "";
  return h(
    "article",
    { class: "card form" },
    h("h2", {}, REASONS[incident.reason]),
    h("p", {}, `${party(incident.reporterName, incident.reporterRole)} → ${party(incident.reportedName, incident.reportedRole)}`),
    link ? h("p", {}, link) : "",
    h("p", { class: "muted" }, `Abierta el ${dateFormat.format(new Date(incident.createdAt))} · ${incident.reporterEmail} → ${incident.reportedEmail}`),
    h("p", { class: "note__body" }, incident.description),
    incident.resolution ? h("p", {}, `Resolución: ${incident.resolution}`) : "",
    ...actions,
  );
}

/** CU-37, CU-38 · /admin/incidencias: the administrator reviews and closes incidents. */
export async function renderAdminIncidents(root: HTMLElement): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  if (user.role !== "ADMIN") {
    navigate("/inicio", { replace: true });
    return;
  }

  const status = TABS.find((tab) => tab.status === queryParam("estado"))?.status ?? "OPEN";
  const list = h("div", { class: "visit-list" });
  const load = (message: HTMLElement | null = null): void => {
    listIncidents(status)
      .then(({ incidents }) => {
        const reload = (text: HTMLElement): void => {
          load(text);
        };
        list.replaceChildren(
          message ?? "",
          ...(incidents.length === 0 ? [h("p", { class: "muted" }, "No hay incidencias en este estado.")] : incidents.map((i) => incidentCard(i, reload))),
        );
      })
      .catch((error: unknown) => {
        list.replaceChildren(notice("error", error instanceof ApiError ? error.message : "No se han podido cargar las incidencias."));
      });
  };
  load();

  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("h1", { class: "display" }, "Incidencias"),
      h(
        "nav",
        { class: "tabs", "aria-label": "Estado" },
        // Flow 8: the system's tab class (the old "tab" had no style and the active one did not show).
        ...TABS.map((tab) => h("a", { class: "tabs__tab", href: `/admin/incidencias?estado=${tab.status}`, "aria-current": tab.status === status ? "page" : undefined }, tab.label)),
      ),
      list,
    ]),
  );
}
