import type { AdopterAdoptionsResponse, AdopterVisit, ShelterQuota, VisitStatus } from "../../shared/api.js";
import { cancelMyAdoption, listMyAdoptions } from "../api/adoptions.js";
import { currentUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { cancelVisit, listMyVisits } from "../api/visits.js";
import { appLayout } from "../components/app-layout.js";
import { confirmDialog, reasonDialog } from "../components/dialog.js";
import { navFor } from "../components/nav.js";
import { emptyState } from "../components/empty-state.js";
import { icon } from "../components/icons.js";
import { notice } from "../components/notice.js";
import { shelterName } from "../components/shelter-avatar.js";
import { petPlaceholder } from "../components/pet-placeholder.js";
import { openReplaceDialog, openRescheduleDialog } from "../components/visit-request.js";
import { h, mount, queryParam } from "../dom.js";
import { madridTime } from "../madrid-time.js";
import { quotasToShow } from "../visit-quotas.js";
import { navigate } from "../router.js";
import { statusBadge } from "../components/status-badge.js";
import { processMini, stillHolds } from "../components/process-status.js";
import { formatDayMonth, formatDeadline, processByPet, type ProcessStatus } from "../process-status.js";

/** T-47: ready-made reasons for the adopter to cancel an approved adoption (the shelter reads them). */
const ADOPTER_CANCEL_REASONS = [
  "Ha cambiado mi situación personal.",
  "Ya no puedo hacerme cargo en este momento.",
  "Hemos decidido no adoptar por ahora.",
];

export const VISIT_STATUS_LABELS: Record<VisitStatus, string> = {
  PENDING: "Pendiente",
  CONFIRMED: "Confirmada",
  REJECTED: "Rechazada",
  CANCELLED: "Cancelada",
  EXPIRED: "Caducada",
  VOIDED: "Anulada",
  COMPLETED: "Realizada",
  NO_SHOW: "No asistida",
};

const VOID_REASONS: Record<string, string> = {
  PET_RESERVED: "La mascota ha quedado reservada",
  PET_UNLISTED: "La mascota se ha dado de baja",
  ADOPTER_BLOCKED: "La protectora ha restringido tu acceso",
  NO_SHOW: "Tienes una visita no asistida en esta protectora",
  SLOT_CANCELLED: "La protectora cambió o eliminó el turno",
  ADOPTER_SUSPENDED: "Tu cuenta está suspendida",
  ACCOUNT_DELETED: "La cuenta se ha eliminado",
};

const DAY = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "short", day: "numeric", month: "short" });
const DATE = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "long", year: "numeric" });

export const ADOPTION_STATUS_LABELS: Record<string, string> = {
  PENDING: "Solicitud pendiente",
  APPROVED: "Aprobada",
  REJECTED: "Rechazada",
  NOT_SELECTED: "No seleccionada",
  CANCELLED: "Cancelada",
  VOIDED: "Anulada",
  COMPLETED: "Completada",
  RETURNED: "Devuelta",
};

/** CU-21, CU-30: the adopter's adoptions; a pending or approved one can be cancelled with a reason (RN-129). */
function adoptionList(adoptions: AdopterAdoptionsResponse["adoptions"], onCancel: (id: number, petName: string) => void): HTMLElement {
  return h(
    "div",
    { class: "visit-list" },
    ...adoptions.map((adoption) => {
      const side = h("div", { class: "visit-row__side" });
      if (adoption.status === "PENDING" || adoption.status === "APPROVED") {
        const cancel = h("button", { type: "button", class: "button button--secondary button--small" }, "Cancelar");
        cancel.addEventListener("click", () => {
          onCancel(adoption.id, adoption.petName);
        });
        side.append(cancel);
      }
      return h(
        "article",
        { class: "card visit-row visit-row--adoption" },
        h("div", {}, h("a", { href: `/mascotas/${String(adoption.petId)}` }, h("strong", {}, adoption.petName)), h("p", { class: "muted" }, shelterName(adoption.shelterName, adoption.shelterLogoUrl))),
        h("div", {}, h("p", { class: "muted" }, `Solicitada el ${DATE.format(new Date(adoption.requestedAt))}`)),
        statusBadge("adoption", adoption.status, ADOPTION_STATUS_LABELS[adoption.status] ?? adoption.status),
        side,
      );
    }),
  );
}

const isUpcoming = (visit: AdopterVisit): boolean => visit.status === "PENDING" || visit.status === "CONFIRMED";

/** CU-21, RN-89, RN-90, RN-93: one card per shelter with the quota used and when a place frees up. */
function quotaCard(quota: ShelterQuota): HTMLElement {
  if (quota.noShow) {
    return h(
      "article",
      { class: "card quota-card" },
      h("p", { class: "quota-card__shelter" }, shelterName(quota.shelterName, quota.shelterLogoUrl)),
      h("p", {}, h("strong", {}, "No puedes solicitar visitas")),
      h("p", { class: "muted" }, "Tienes una visita no asistida en esta protectora."),
    );
  }
  // 30/11/2026: what is left leads, as a big number; one paw per visit is only a drawing (the
  // free ones filled), so the text alone says it all.
  const free = Math.max(quota.limit - quota.used, 0);
  const paws = Array.from({ length: quota.limit }, (_, index) =>
    h("span", { class: `quota-card__paw${index < quota.used ? "" : " quota-card__paw--free"}` }, icon("paw", 18)),
  );
  // Flow 4: the next free place only matters when the quota is full.
  const next = quota.nextPlaceAt && quota.used >= quota.limit ? ` · próxima plaza libre el ${DATE.format(new Date(quota.nextPlaceAt))}` : "";
  return h(
    "article",
    { class: "card quota-card" },
    h("p", { class: "quota-card__shelter" }, shelterName(quota.shelterName, quota.shelterLogoUrl)),
    h(
      "div",
      { class: "quota-card__free" },
      h("p", {}, h("span", { class: "quota-card__count" }, String(free)), ` ${free === 1 ? "visita libre" : "visitas libres"}`),
      h("span", { class: "quota-card__paws", "aria-hidden": "true" }, ...paws),
    ),
    h("p", { class: "muted quota-card__detail" }, `${String(quota.used)} de ${String(quota.limit)} usadas · en los últimos ${String(quota.windowMonths)} meses${next}`),
  );
}

/**
 * T-47 (30/11/2026): the quota section, under the tabs: only the shelters with something to say,
 * the most limiting first, one row; the others folded behind "Ver las otras N protectoras".
 */
function quotaSection(quotas: ShelterQuota[]): HTMLElement | null {
  const { shown, folded } = quotasToShow(quotas);
  if (shown.length === 0) return null;
  const more =
    folded.length === 0
      ? null
      : h(
          "details",
          { class: "quota-more" },
          h("summary", { class: "more-filters__toggle" }, folded.length === 1 ? "Ver la otra protectora" : `Ver las otras ${String(folded.length)} protectoras`),
          h("div", { class: "quota-list" }, ...folded.map(quotaCard)),
        );
  return h("section", { class: "quota-section", "aria-label": "Tus visitas por protectora" }, h("div", { class: "quota-list" }, ...shown.map(quotaCard)), more);
}

/** Why a closed visit closed (RN-96, RN-101, RN-109). */
function closedText(visit: AdopterVisit): string {
  switch (visit.status) {
    case "REJECTED":
      return visit.rejectionReason ? `Motivo: ${visit.rejectionReason}` : "La protectora la rechazó";
    case "CANCELLED":
      return visit.cancelledBy === "SHELTER" ? "La protectora la canceló" : "La cancelaste";
    case "EXPIRED":
      return "La protectora no respondió a tiempo";
    case "VOIDED":
      return VOID_REASONS[visit.voidReason ?? ""] ?? "Anulada";
    case "NO_SHOW":
      return "La protectora registró tu ausencia";
    default:
      return "";
  }
}

interface RowActions {
  onCancel: (visit: AdopterVisit) => void;
  onReschedule: (visit: AdopterVisit) => void;
  onReplace: (visit: AdopterVisit) => void;
  /** False when "Solicitar adopción" already takes the screen's one orange button. */
  replaceIsPrimary: boolean;
}

/**
 * T-47: the mini process on the visit that decides the next step with that pet (RN-116): request the
 * adoption until its deadline, or ask for another visit. `primary`: the screen's one orange button.
 */
function processSide(visit: AdopterVisit, status: ProcessStatus, primary: boolean): Node[] {
  if (status.visit?.id !== visit.id || !visit.adoptionDeadline) return [];
  if (status.step === "CAN_ADOPT") {
    return [
      // 1/12/2026: only the deadline in bold, so the note does not compete with the button.
      h("span", { class: "visit-row__note" }, "Puedes pedir su adopción hasta el ", h("strong", {}, formatDayMonth(visit.adoptionDeadline))),
      h("a", { class: `button button--small ${primary ? "button--primary" : "button--secondary"}`, href: `/mascotas/${String(visit.petId)}/adoptar` }, "Solicitar adopción"),
    ];
  }
  if (status.step === "VISIT_EXPIRED") {
    const mini = processMini(status);
    return [mini ?? h("span", {}), h("a", { class: "button button--secondary button--small", href: `/mascotas/${String(visit.petId)}` }, "Pedir otra visita")];
  }
  return [];
}

function visitRow(visit: AdopterVisit, { onCancel, onReschedule, onReplace, replaceIsPrimary }: RowActions, process: Node[] = []): HTMLElement {
  const side = h("div", { class: "visit-row__side" });
  if (visit.status === "PENDING") {
    // RN-94: until when the shelter has to answer.
    side.append(h("span", { class: "muted" }, visit.respondBy ? `La protectora responde antes del ${formatDeadline(visit.respondBy)}` : "Pendiente de respuesta de la protectora"));
  }
  if (isUpcoming(visit)) {
    // RN-97, RN-98, RN-195: the server says whether there is still enough notice to cancel or reschedule.
    if (visit.canCancel) {
      const reschedule = h("button", { type: "button", class: "button button--secondary button--small" }, "Reprogramar");
      reschedule.addEventListener("click", () => {
        onReschedule(visit);
      });
      // 30/11/2026: cancelling is the delicate one: a soft red edge, last in the row (it still asks first).
      const cancel = h("button", { type: "button", class: "button button--danger-soft button--small" }, "Cancelar visita");
      cancel.addEventListener("click", () => {
        onCancel(visit);
      });
      side.append(reschedule, cancel);
    } else {
      // Flow 4: a way out when it is too late to cancel.
      side.append(
        h(
          "span",
          { class: "muted" },
          "Ya no se puede cancelar ni reprogramar. Si no puedes ir, ",
          h("a", { href: "/mensajes" }, "escribe a la protectora"),
          ".",
        ),
      );
    }
  } else if (process.length > 0) {
    side.append(...process);
  } else {
    side.append(h("span", { class: "muted" }, closedText(visit)));
    // RN-111: the server checks that it was confirmed and has not been replaced yet.
    if (visit.status === "VOIDED" && visit.voidReason === "SLOT_CANCELLED") {
      const replace = h("button", { type: "button", class: `button button--small ${replaceIsPrimary ? "button--primary" : "button--secondary"}` }, "Elegir otro turno");
      replace.addEventListener("click", () => {
        onReplace(visit);
      });
      side.append(replace);
    }
    // CU-36, CU-38: a no-show the adopter disagrees with is claimed through an incident.
    if (visit.status === "NO_SHOW") {
      side.append(
        h("a", { class: "button button--secondary button--small", href: `/incidencias/nueva?usuario=${String(visit.shelterId)}&visita=${String(visit.id)}` }, "Reclamar la ausencia"),
      );
    }
  }
  return h(
    "article",
    { class: "card visit-row" },
    // 30/11/2026: the photo opens the pet's profile too; out of the tab order, the name is the same link.
    h(
      "a",
      { class: "visit-row__photo-link", href: `/mascotas/${String(visit.petId)}`, tabindex: "-1", "aria-hidden": "true" },
      visit.photoUrl ? h("img", { class: "visit-row__photo", src: visit.photoUrl, alt: "" }) : petPlaceholder("visit-row__photo pet-card__photo--empty"),
    ),
    // 30/11/2026: the pet's name and its shelter, larger, so the row reads by who and where.
    h(
      "div",
      {},
      h("a", { class: "visit-row__pet", href: `/mascotas/${String(visit.petId)}` }, visit.petName),
      h(
        "p",
        { class: "visit-row__shelter" },
        shelterName(visit.shelterName, visit.shelterLogoUrl),
        // Flow 4 (mockup 08), 30/11/2026: the chat sits by the shelter, the one the adopter talks to.
        isUpcoming(visit) ? h("a", { class: "visit-row__chat", href: "/mensajes", "aria-label": `Chat con ${visit.shelterName}` }, icon("chat", 16), "Chat") : null,
      ),
    ),
    h("div", {}, h("strong", {}, DAY.format(new Date(visit.startsAt))), h("p", { class: "muted" }, `${madridTime(visit.startsAt)} – ${madridTime(visit.endsAt)}`)),
    statusBadge("visit", visit.status, VISIT_STATUS_LABELS[visit.status]),
    side,
  );
}

/** CU-21 · /visitas: upcoming visits and history, with the quota at each shelter. */
export async function renderVisits(root: HTMLElement): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  if (user.role !== "ADOPTER") {
    navigate("/inicio", { replace: true });
    return;
  }

  const history = queryParam("pestana") === "historial";
  const message = h("div", {});
  let content: Node[];
  try {
    const [{ visits, quotas }, { adoptions }] = await Promise.all([listMyVisits(), listMyAdoptions()]);
    const onCancelAdoption = (id: number, petName: string): void => {
      // RN-129: the reason is required (the dialog and the server check it).
      void reasonDialog({
        title: `¿Cancelar la adopción de ${petName}?`,
        body: `${petName} volverá a estar disponible para otras familias. Le enviaremos el motivo a la protectora.`,
        label: "Motivo de la cancelación",
        required: true,
        emptyError: "Indica el motivo de la cancelación.",
        quickReasons: ADOPTER_CANCEL_REASONS,
        confirmLabel: "Cancelar adopción",
        cancelLabel: "Volver",
        tone: "danger",
      }).then((reason) => {
        if (reason === null) return;
        cancelMyAdoption(id, { reason }).then(
          () => void renderVisits(root),
          (error: unknown) => message.replaceChildren(notice("error", error instanceof ApiError ? error.message : "No se ha podido cancelar la adopción.")),
        );
      });
    };
    // T-47: each pet's process, to tell on its decisive visit whether the adoption can be requested.
    const processes = processByPet(visits, adoptions);
    // RN-113, RN-118, RN-124: the server confirms the steps the lists cannot know.
    const holds = await Promise.all(processes.map((p) => stillHolds(p.status.step, p.petId)));
    const processOf = new Map(processes.filter((_, index) => holds[index]).map((p) => [p.petId, p.status]));
    const upcoming = visits.filter(isUpcoming);
    const past = visits.filter((visit) => !isUpcoming(visit)).reverse();
    const shown = history ? past : upcoming;
    // One orange per screen: the first "Solicitar adopción" shown takes it; "Elegir otro turno" only if none.
    const adoptsHere = (visit: AdopterVisit): boolean => {
      const status = processOf.get(visit.petId);
      return status?.step === "CAN_ADOPT" && status.visit?.id === visit.id;
    };
    const primaryVisitId = shown.find(adoptsHere)?.id ?? null;
    const sideFor = (visit: AdopterVisit): Node[] => {
      const status = processOf.get(visit.petId);
      return status ? processSide(visit, status, visit.id === primaryVisitId) : [];
    };
    const onCancel = (visit: AdopterVisit): void => {
      void confirmDialog({
        title: `¿Cancelar la visita para conocer a ${visit.petName}?`,
        body: "Avisaremos a la protectora y la plaza quedará libre para otra persona.",
        confirmLabel: "Cancelar visita",
        cancelLabel: "Volver",
        tone: "danger",
      }).then((ok) => {
        if (!ok) return;
        cancelVisit(visit.id).then(
          () => void renderVisits(root),
          (error: unknown) => message.replaceChildren(notice("error", error instanceof ApiError ? error.message : "No se ha podido cancelar la visita.")),
        );
      });
    };
    const onReschedule = (visit: AdopterVisit): void => {
      openRescheduleDialog(visit, () => void renderVisits(root));
    };
    const onReplace = (visit: AdopterVisit): void => {
      openReplaceDialog(visit, () => void renderVisits(root));
    };
    const tab = (label: string, count: number, href: string, current: boolean) =>
      h("a", { class: "tabs__tab", href, "aria-current": current ? "page" : undefined }, `${label} (${String(count)})`);
    content = [
      h("nav", { class: "tabs", "aria-label": "Visitas" }, tab("Próximas", upcoming.length, "/visitas", !history), tab("Historial", past.length, "/visitas?pestana=historial", history)),
      // 30/11/2026 (mockup app-adoptante/08): how many visits are left at each shelter, first.
      quotaSection(quotas),
      message,
      shown.length === 0
        ? history
          ? emptyState({
              illustration: "calendar",
              title: "Todavía no tienes visitas pasadas",
              text: "Aquí guardaremos las visitas que hagas, para que sepas cuándo puedes pedir la adopción.",
              secondary: { label: "Ver mis próximas visitas", href: "/visitas" },
            })
          : emptyState({
              illustration: "calendar",
              title: "No tienes visitas próximas",
              text: "Conocer a una mascota en persona es el primer paso para adoptarla. Pide una visita desde su ficha.",
              action: { label: "Explorar mascotas", href: "/mascotas" },
            })
        : h("div", { class: "visit-list" }, ...shown.map((visit) => visitRow(visit, { onCancel, onReschedule, onReplace, replaceIsPrimary: primaryVisitId === null }, sideFor(visit)))),
      // Flow 4: adoptions get a real section title (mockup 10).
      adoptions.length > 0 ? h("h2", { class: "section-title" }, "Mis adopciones") : null,
      adoptions.length > 0 ? adoptionList(adoptions, onCancelAdoption) : null,
    ].filter((node): node is HTMLElement => node !== null);
  } catch (error) {
    content = [notice("error", error instanceof ApiError ? error.message : "No se han podido cargar tus visitas.")];
  }

  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("h1", { class: "display" }, "Visitas"),
      h("p", { class: "page-lead" }, "Tus solicitudes de visita y las visitas que ya has hecho. Las horas son de Madrid."),
      ...content,
    ]),
  );
}
