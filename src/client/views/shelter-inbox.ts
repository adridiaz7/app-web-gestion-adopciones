import type { AttendanceVisit, InboxVisit, PendingAdoptionsOfPet } from "../../shared/api.js";
import { cancelShelterAdoption, deliverAdoption, listShelterAdoptions, returnAdoption } from "../api/adoptions.js";
import { currentUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { cancelVisitAsShelter, confirmVisit, getAttendanceToMark, getInbox, registerNoShow, rejectVisit } from "../api/visits.js";
import { appLayout } from "../components/app-layout.js";
import { confirmDialog, reasonDialog } from "../components/dialog.js";
import { navFor } from "../components/nav.js";
import { emptyState } from "../components/empty-state.js";
import { notice } from "../components/notice.js";
import { petThumb } from "../components/pet-thumb.js";
import { cancelVisitDialog, noShowDialog, rejectVisitDialog } from "../components/visit-dialogs.js";
import { h, mount } from "../dom.js";
import { madridTime } from "../madrid-time.js";
import { navigate } from "../router.js";

const DAY = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "short", day: "numeric", month: "short" });
const DATE_TIME = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", dateStyle: "medium", timeStyle: "short" });

const errorText = (error: unknown, fallback: string): string => (error instanceof ApiError ? error.message : fallback);

/** T-47: ready-made reasons for the shelter to cancel an approved adoption (the adopter reads them). */
const CANCEL_REASONS = [
  "No hemos podido acordar la entrega.",
  "La mascota tiene un problema de salud que impide la entrega.",
  "No hemos recibido la documentación necesaria.",
];

/** A success notice to show once the inbox has been drawn again after an action. */
let flash: HTMLElement | null = null;

function inboxRow(visit: InboxVisit, actions: HTMLElement, note: string): HTMLElement {
  return h(
    "article",
    { class: "card visit-row visit-row--inbox" },
    h("div", {}, h("strong", {}, visit.petName), h("p", {}, h("a", { href: `/protectora/adoptantes/${String(visit.adopterId)}` }, visit.adopterName))),
    h("div", {}, h("strong", {}, DAY.format(new Date(visit.startsAt))), h("p", { class: "muted" }, `${madridTime(visit.startsAt)} – ${madridTime(visit.endsAt)}`)),
    h("span", { class: "muted" }, note),
    actions,
  );
}

/** CU-22 · /protectora/solicitudes: requests waiting for an answer and upcoming confirmed visits. */
export async function renderShelterInbox(root: HTMLElement): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  if (user.role !== "SHELTER") {
    navigate("/inicio", { replace: true });
    return;
  }

  const message = h("div", {}, flash);
  flash = null;
  const reload = (): void => void renderShelterInbox(root);
  /** Reloads the inbox and shows `success` at the top of the new one. */
  const reloadWith = (success: HTMLElement) => (): void => {
    flash = success;
    reload();
  };
  const fail = (error: unknown): void => {
    message.replaceChildren(notice("error", errorText(error, "No se ha podido guardar.")));
  };
  const button = (label: string, primary: boolean, onClick: () => void): HTMLButtonElement => {
    const b = h("button", { type: "button", class: `button button--small ${primary ? "button--primary" : "button--secondary"}` }, label);
    b.addEventListener("click", onClick);
    return b;
  };

  let content: Node[];
  try {
    const [{ pending, upcoming }, { adoptions, pendingByPet }, { visits: attendance }] = await Promise.all([
      getInbox(),
      listShelterAdoptions(),
      getAttendanceToMark(),
    ]);
    // CU-22, CU-28: the pets with adoption requests to decide, compared on their candidates page.
    const decideRow = (pet: PendingAdoptionsOfPet): HTMLElement =>
      h(
        "article",
        { class: "card visit-row inbox-decide" },
        petThumb(pet.photoUrl),
        h("div", {}, h("strong", {}, pet.petName), h("p", { class: "muted" }, `${String(pet.candidates)} ${pet.candidates === 1 ? "candidato" : "candidatos"}`)),
        h("span", { class: "muted" }, `Solicitud más antigua: ${DATE_TIME.format(new Date(pet.oldestRequestAt))}`),
        h("a", { class: "button button--small button--secondary", href: `/protectora/mascotas/${String(pet.petId)}/candidatos` }, "Comparar candidatos"),
      );
    // CU-26, RN-105: a visit already over can be marked as a no-show until its deadline.
    const attendanceRow = (visit: AttendanceVisit): HTMLElement =>
      inboxRow(
        { ...visit, respondBy: null },
        h(
          "span",
          { class: "slot-card__actions" },
          button("Marcar ausencia", false, () => {
            void noShowDialog(visit).then((ok) => {
              if (ok) registerNoShow(visit.id).then(reloadWith(notice("success", "Ausencia registrada.")), fail);
            });
          }),
        ),
        `Puedes marcarla hasta el ${DATE_TIME.format(new Date(visit.markBy))}`,
      );
    // CU-30, CU-31, CU-32: an approved adoption is delivered or cancelled; a completed one can be returned.
    const adoptionRow = (adoption: (typeof adoptions)[number]): HTMLElement => {
      const actions =
        adoption.status === "APPROVED"
          ? [
              button("Registrar entrega", true, () => {
                void confirmDialog({
                  title: `¿${adoption.petName} se ha ido ya con ${adoption.adopterName}?`,
                  body: "Registraremos la entrega y la adopción quedará completada.",
                  confirmLabel: "Sí, registrar la entrega",
                  cancelLabel: "Todavía no",
                  tone: "default",
                }).then((ok) => {
                  if (!ok) return;
                  const home = notice("success", `${adoption.petName} ya está en casa`, `Hemos registrado la entrega a ${adoption.adopterName}. La adopción está completada.`);
                  deliverAdoption(adoption.id).then(reloadWith(home), fail);
                });
              }),
              button("Cancelar adopción", false, () => {
                // RN-129: the reason is required (the dialog and the server check it).
                void reasonDialog({
                  title: `¿Cancelar la adopción de ${adoption.petName}?`,
                  body: `${adoption.petName} volverá a estar disponible. Le enviaremos el motivo a ${adoption.adopterName}.`,
                  label: "Motivo de la cancelación",
                  required: true,
                  emptyError: "Indica el motivo de la cancelación.",
                  quickReasons: CANCEL_REASONS,
                  confirmLabel: "Cancelar adopción",
                  cancelLabel: "Volver",
                  tone: "danger",
                }).then((reason) => {
                  if (reason !== null) cancelShelterAdoption(adoption.id, { reason }).then(reloadWith(notice("success", "Adopción cancelada. Hemos avisado al adoptante.")), fail);
                });
              }),
            ]
          : [
              button("Registrar devolución", false, () => {
                // RN-131: a return needs its reason.
                void reasonDialog({
                  title: `¿${adoption.petName} ha vuelto a la protectora?`,
                  body: `La adopción quedará como devuelta y ${adoption.petName} volverá a estar disponible.`,
                  label: "Motivo de la devolución",
                  required: true,
                  emptyError: "Indica el motivo de la devolución.",
                  confirmLabel: "Registrar devolución",
                  cancelLabel: "Volver",
                  tone: "danger",
                }).then((reason) => {
                  if (reason !== null) returnAdoption(adoption.id, { reason }).then(reloadWith(notice("success", "Devolución registrada.")), fail);
                });
              }),
            ];
      return h(
        "article",
        { class: "card visit-row visit-row--inbox" },
        h("div", {}, h("strong", {}, adoption.petName), h("p", {}, h("a", { href: `/protectora/adoptantes/${String(adoption.adopterId)}` }, adoption.adopterName))),
        h("span", { class: "muted" }, adoption.status === "APPROVED" ? "Aprobada, pendiente de entrega" : `Entregada el ${DATE_TIME.format(new Date(adoption.deliveredAt ?? ""))}`),
        h("span", { class: "slot-card__actions" }, ...actions),
      );
    };
    // CU-24: confirm or reject (RN-96: optional reason).
    const pendingRow = (visit: InboxVisit): HTMLElement =>
      inboxRow(
        visit,
        h(
          "span",
          { class: "slot-card__actions" },
          button("Confirmar", true, () => {
            confirmVisit(visit.id).then(reload, fail);
          }),
          button("Rechazar", false, () => {
            void rejectVisitDialog(visit).then((reason) => {
              if (reason !== null) rejectVisit(visit.id, { reason }).then(reloadWith(notice("success", "Solicitud rechazada. Hemos avisado al adoptante.")), fail);
            });
          }),
        ),
        visit.respondBy ? `Responde antes del ${DATE_TIME.format(new Date(visit.respondBy))}` : "",
      );
    // CU-25, RN-100: the shelter can cancel a confirmed visit at any time.
    const upcomingRow = (visit: InboxVisit): HTMLElement =>
      inboxRow(
        visit,
        h(
          "span",
          { class: "slot-card__actions" },
          button("Cancelar visita", false, () => {
            void cancelVisitDialog(visit).then((ok) => {
              if (ok) cancelVisitAsShelter(visit.id).then(reloadWith(notice("success", "Visita cancelada. Hemos avisado al adoptante.")), fail);
            });
          }),
        ),
        "Confirmada",
      );
    // G4: with nothing at all, one warm empty state instead of five notices.
    const nothing = [pending, pendingByPet, attendance, upcoming, adoptions].every((list) => list.length === 0);
    content = nothing
      ? [
          message,
          emptyState({
            illustration: "inbox",
            title: "Todo al día",
            text: "No tienes nada pendiente. Publica turnos para que los adoptantes puedan pedir visitas a tus mascotas.",
            action: { label: "Publicar turnos", href: "/protectora/turnos" },
            secondary: { label: "Ver mis mascotas", href: "/protectora/mascotas" },
          }),
        ]
      : [
          message,
          h("h2", { class: "overline" }, "Solicitudes pendientes"),
          pending.length === 0
            ? emptyState({ compact: true, illustration: "inbox", title: "Nada por responder", text: "Cuando un adoptante pida una visita, la verás aquí." })
            : h("div", { class: "visit-list" }, ...pending.map(pendingRow)),
          h("h2", { class: "overline" }, "Adopciones por decidir"),
          pendingByPet.length === 0
            ? emptyState({ compact: true, illustration: "document", title: "Ninguna adopción por decidir", text: "Las solicitudes de adopción llegan después de una visita realizada." })
            : h("div", { class: "visit-list" }, ...pendingByPet.map(decideRow)),
          h("h2", { class: "overline" }, "Ausencias por marcar"),
          attendance.length === 0
            ? emptyState({ compact: true, illustration: "clock", title: "Ninguna ausencia por marcar", text: "Aquí salen las visitas confirmadas que ya han terminado, mientras puedas marcarlas." })
            : h("div", { class: "visit-list" }, ...attendance.map(attendanceRow)),
          h("h2", { class: "overline" }, "Próximas visitas confirmadas"),
          upcoming.length === 0
            ? emptyState({ compact: true, illustration: "calendar", title: "Sin visitas próximas", text: "Las visitas que confirmes aparecerán aquí." })
            : h("div", { class: "visit-list" }, ...upcoming.map(upcomingRow)),
          h("h2", { class: "overline" }, "Adopciones aprobadas y entregadas"),
          adoptions.length === 0
            ? emptyState({ compact: true, illustration: "heart", title: "Aún no hay adopciones aprobadas", text: "Cuando elijas a un adoptante, registrarás aquí la entrega." })
            : h("div", { class: "visit-list" }, ...adoptions.map(adoptionRow)),
        ];
  } catch (error) {
    content = [notice("error", errorText(error, "No se ha podido cargar la bandeja."))];
  }

  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("p", { class: "overline" }, "Protectora"),
      h("h1", { class: "display" }, "Solicitudes"),
      h("p", { class: "muted" }, "Responde a las solicitudes de visita antes de que caduquen. Las horas son de Madrid."),
      ...content,
    ]),
  );
}
