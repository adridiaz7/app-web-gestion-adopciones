import type { AttendanceVisit, InboxVisit, PendingAdoptionsOfPet } from "../../shared/api.js";
import { cancelShelterAdoption, deliverAdoption, listShelterAdoptions, returnAdoption } from "../api/adoptions.js";
import { currentUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { cancelVisitAsShelter, confirmVisit, getAttendanceToMark, getInbox, registerNoShow, rejectVisit } from "../api/visits.js";
import { appLayout } from "../components/app-layout.js";
import { confirmDialog, reasonDialog } from "../components/dialog.js";
import { navFor } from "../components/nav.js";
import { emptyState } from "../components/empty-state.js";
import { icon, type IconName } from "../components/icons.js";
import { statusBadge } from "../components/status-badge.js";
import { notice } from "../components/notice.js";
import { petThumb } from "../components/pet-thumb.js";
import { cancelVisitDialog, noShowDialog, rejectVisitDialog } from "../components/visit-dialogs.js";
import { h, mount } from "../dom.js";
import { inboxTiles, sectionOrder, timeLeft, type InboxData, type InboxKey, type InboxTile } from "../inbox-summary.js";
import { madridTime } from "../madrid-time.js";
import { navigate } from "../router.js";

const DAY = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "short", day: "numeric", month: "short" });
const DATE = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "long", year: "numeric" });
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

/** Flow 6: the time left as words ("Quedan 5 h"), in warning under URGENT_HOURS (timeLeft); the exact time in the title. */
function deadlineBadge(iso: string): HTMLElement {
  const left = timeLeft(iso);
  const text = left.hours < 1 ? "Queda menos de 1 h" : `Quedan ${left.text}`;
  return h(
    "span",
    { class: `badge badge--icon ${left.urgent ? "badge--warning" : "badge--neutral"}`, title: `Responde antes del ${DATE_TIME.format(new Date(iso))}` },
    icon("clock", 14),
    text,
  );
}

/** Flow 6: one sentence says who, which pet and when; then the adopter's profile and the chat. */
function inboxRow(visit: InboxVisit, actions: HTMLElement, note: Node | string, verb = "quiere conocer a"): HTMLElement {
  const when = `${DAY.format(new Date(visit.startsAt))}, ${madridTime(visit.startsAt)}–${madridTime(visit.endsAt)}`;
  return h(
    "article",
    { class: "card inbox-row" },
    h(
      "div",
      { class: "inbox-row__main" },
      h("p", { class: "inbox-row__sentence" }, h("strong", {}, visit.adopterName), ` ${verb} `, h("strong", {}, visit.petName)),
      h("p", { class: "muted" }, when),
      h(
        "p",
        { class: "inbox-row__links" },
        h("a", { href: `/protectora/adoptantes/${String(visit.adopterId)}` }, "Ver perfil"),
        h("a", { href: "/mensajes" }, "Abrir chat"),
      ),
    ),
    typeof note === "string" ? h("span", { class: "muted" }, note) : note,
    actions,
  );
}

const sectionTitle = (iconName: IconName, text: string, count: number): HTMLElement =>
  h("h2", { class: "inbox-section" }, icon(iconName, 20), text, h("span", { class: "section-title__count" }, ` (${String(count)})`));

interface InboxSection {
  icon: IconName;
  title: string;
  /** `primary`: the row carries the screen's one orange button (only the first row of the page). */
  rows: (primary: boolean) => HTMLElement[];
}

const TILE_ICON: Record<InboxKey, IconName> = { respond: "calendar", decide: "document", mark: "clock", upcoming: "calendar" };
const sectionId = (key: InboxKey): string => `bandeja-${key}`;

/**
 * T-47 (critique of 30/11/2026, option A): what is pending at a glance. Each counter jumps to its
 * section; at zero it stays, dimmed, saying "Al día".
 */
function inboxBoard(tiles: InboxTile[]): HTMLElement {
  return h(
    "ul",
    { class: "inbox-board", "aria-label": "Lo pendiente, de un vistazo" },
    ...tiles.map((tile) => {
      const body = [
        h("span", { class: "inbox-tile__head" }, icon(TILE_ICON[tile.key], 20), h("span", { class: "inbox-tile__count" }, String(tile.count))),
        h("span", { class: "inbox-tile__label" }, tile.label),
        h("span", { class: `inbox-tile__hint${tile.urgent ? " inbox-tile__hint--urgent" : ""}` }, tile.urgent ? icon("clock", 14) : null, tile.hint),
      ];
      return h(
        "li",
        {},
        tile.count === 0
          ? h("div", { class: "inbox-tile inbox-tile--done" }, ...body)
          : h("a", { class: `inbox-tile${tile.urgent ? " inbox-tile--urgent" : ""}`, href: `#${sectionId(tile.key)}` }, ...body),
      );
    }),
  );
}

/** The sections with something, most urgent first (sectionOrder); the first row gets the orange. */
function inboxSections(data: InboxData, sections: Record<InboxKey, InboxSection>): Node[] {
  return sectionOrder(data).flatMap((key, index) => {
    const section = sections[key];
    const rows = section.rows(index === 0);
    const title = sectionTitle(section.icon, section.title, rows.length);
    title.id = sectionId(key);
    // The counters jump here: the heading takes the focus, so the keyboard goes on from the section.
    title.tabIndex = -1;
    return [title, h("div", { class: "visit-list" }, ...rows)];
  });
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

  // Flow 6: the result of an action is announced, and stays in view.
  const message = h("div", { "aria-live": "polite" }, flash);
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
  const confirmButton = (label: string, primary: boolean, onClick: () => void): HTMLButtonElement => {
    const b = h("button", { type: "button", class: `button button--small ${primary ? "button--primary" : "button--secondary"} button--icon`, "aria-label": label }, icon("check", 16), "Confirmar visita");
    b.addEventListener("click", onClick);
    return b;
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
    const decideRow = (pet: PendingAdoptionsOfPet, primary: boolean): HTMLElement =>
      h(
        "article",
        { class: "card visit-row inbox-decide" },
        petThumb(pet.photoUrl),
        h("div", {}, h("strong", {}, pet.petName), h("p", { class: "muted" }, `${String(pet.candidates)} ${pet.candidates === 1 ? "candidato" : "candidatos"}`)),
        h("span", { class: "muted" }, `Solicitud más antigua: ${DATE_TIME.format(new Date(pet.oldestRequestAt))}`),
        h("a", { class: `button button--small ${primary ? "button--primary" : "button--secondary"}`, href: `/protectora/mascotas/${String(pet.petId)}/candidatos` }, "Comparar candidatos"),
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
              button("Registrar entrega", false, () => {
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
        h(
          "span",
          { class: "inbox-adoption__state" },
          statusBadge("adoption", adoption.status, adoption.status === "APPROVED" ? "Aprobada" : "Completada"),
          h("span", { class: "muted" }, adoption.status === "APPROVED" ? "Pendiente de entrega" : `Entregada el ${DATE.format(new Date(adoption.deliveredAt ?? ""))}`),
        ),
        h("span", { class: "slot-card__actions" }, ...actions),
      );
    };
    // CU-24: confirm or reject (RN-96: optional reason).
    const pendingRow = (visit: InboxVisit, primary: boolean): HTMLElement =>
      inboxRow(
        visit,
        h(
          "span",
          { class: "slot-card__actions" },
          // Flow 6: no orange in every row (only the page's first one); the button names what it confirms.
          confirmButton(`Confirmar visita de ${visit.adopterName}`, primary, () => {
            confirmVisit(visit.id).then(reloadWith(notice("success", `Visita confirmada. Hemos avisado a ${visit.adopterName}.`)), fail);
          }),
          button("Rechazar", false, () => {
            void rejectVisitDialog(visit).then((reason) => {
              if (reason !== null) rejectVisit(visit.id, { reason }).then(reloadWith(notice("success", "Solicitud rechazada. Hemos avisado al adoptante.")), fail);
            });
          }),
        ),
        visit.respondBy ? deadlineBadge(visit.respondBy) : "",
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
        statusBadge("visit", "CONFIRMED", "Confirmada"),
        "visitará a",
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
      : (() => {
          // Inside each section, the sooner deadline first (the server sends visits by date).
          const byDeadline = [...pending].sort((a, b) => (a.respondBy ?? "9999").localeCompare(b.respondBy ?? "9999"));
          const byWaiting = [...pendingByPet].sort((a, b) => a.oldestRequestAt.localeCompare(b.oldestRequestAt));
          const byMarkBy = [...attendance].sort((a, b) => a.markBy.localeCompare(b.markBy));
          const data: InboxData = { pending: byDeadline, decide: byWaiting, attendance: byMarkBy, upcoming };
          return [
            inboxBoard(inboxTiles(data)),
            message,
            ...inboxSections(data, {
              respond: { icon: "calendar", title: "Visitas por responder", rows: (primary) => byDeadline.map((v, i) => pendingRow(v, primary && i === 0)) },
              decide: { icon: "document", title: "Adopciones por decidir", rows: (primary) => byWaiting.map((p, i) => decideRow(p, primary && i === 0)) },
              mark: { icon: "clock", title: "Ausencias por marcar", rows: () => byMarkBy.map(attendanceRow) },
              upcoming: { icon: "calendar", title: "Próximas visitas", rows: () => upcoming.map(upcomingRow) },
            }),
            // A record, not something pending: after the rest, and only when it has something.
            ...(adoptions.length > 0
              ? [sectionTitle("heart", "Adopciones aprobadas y entregadas", adoptions.length), h("div", { class: "visit-list" }, ...adoptions.map(adoptionRow))]
              : []),
          ];
        })();
  } catch (error) {
    content = [notice("error", errorText(error, "No se ha podido cargar la bandeja."))];
  }

  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("h1", { class: "display" }, "Solicitudes"),
      h("p", { class: "page-lead" }, "Aquí tienes lo que espera tu respuesta, lo más urgente primero."),
      ...content,
    ]),
  );
}
