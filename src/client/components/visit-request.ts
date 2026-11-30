import type { AdopterVisit, AvailableSlot, AvailableSlotsResponse, PetProfile, VisitRequestResponse } from "../../shared/api.js";
import { ApiError } from "../api/client.js";
import { getRules } from "../api/rules.js";
import { getShelterPage } from "../api/shelters.js";
import { getAvailableSlots, getReplacementSlots, replaceVisit, requestVisit, rescheduleVisit } from "../api/visits.js";
import { h } from "../dom.js";
import { madridDate, madridTime } from "../madrid-time.js";
import { navigate } from "../router.js";
import { icon } from "./icons.js";
import { notice } from "./notice.js";
import { shelterName } from "./shelter-avatar.js";

const DAY = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "long", day: "numeric", month: "long" });

const placesLabel = (n: number): string => (n === 1 ? "1 plaza libre" : `${String(n)} plazas libres`);
const errorText = (error: unknown, fallback: string): string => (error instanceof ApiError ? error.message : fallback);

/** The available slots (RN-194) grouped by day, as radio buttons. */
function slotChoices(slots: AvailableSlot[]): HTMLElement {
  const days = new Map<string, AvailableSlot[]>();
  for (const slot of slots) {
    const key = madridDate(slot.startsAt);
    days.set(key, [...(days.get(key) ?? []), slot]);
  }
  return h(
    "fieldset",
    { class: "visit-slots" },
    h("legend", { class: "overline" }, "Elige día y franja"),
    ...[...days.values()].map((daySlots) =>
      h(
        "div",
        { class: "visit-slots__day" },
        h("p", { class: "visit-slots__date" }, DAY.format(new Date(daySlots[0]?.startsAt ?? ""))),
        ...daySlots.map((slot) =>
          h(
            "label",
            { class: "visit-slot" },
            h("input", { type: "radio", name: "slot", value: String(slot.id), required: true }),
            h("strong", {}, `${madridTime(slot.startsAt)} – ${madridTime(slot.endsAt)}`),
            h("span", { class: "muted" }, placesLabel(slot.freePlaces)),
          ),
        ),
      ),
    ),
  );
}

/** Flow 3: what the adopter should know before choosing, with the figures from the configuration (T-61). */
async function visitFacts(pet: PetProfile): Promise<HTMLElement> {
  const [rules, page] = await Promise.all([getRules().catch(() => null), getShelterPage(pet.shelter.id).catch(() => null)]);
  const adopt = pet.sex === "FEMALE" ? "adoptarla" : "adoptarle";
  const items = [
    `Visitar a ${pet.name} es el primer paso para poder ${adopt}.`,
    page ? `La visita es en la protectora: ${page.shelter.address}, ${page.shelter.locality}.` : null,
    rules
      ? `Solo ves turnos con al menos ${String(rules.visitMinNoticeHours)} h de antelación. La protectora tiene ${String(rules.visitResponseDeadlineHours)} h para responder; si no lo hace, la solicitud caduca.`
      : "Solo ves turnos con la antelación mínima y plazas libres. Si la protectora no responde a tiempo, la solicitud caduca.",
  ];
  return h("ul", { class: "visit-request__facts" }, ...items.filter((item): item is string => item !== null).map((item) => h("li", {}, item)));
}

/**
 * CU-23 · "Solicitar visita" on a pet's profile: a button that opens a dialog with the slots
 * available for that pet (RN-194) and sends the request.
 */
export function visitRequestButton(pet: PetProfile): HTMLElement {
  const open = h("button", { type: "button", class: "button button--primary" }, icon("calendar", 18), "Solicitar visita");
  const body = h("div", { class: "visit-request__body" });
  const close = h("button", { type: "button", class: "button button--secondary" }, "Cancelar");
  const closeX = h("button", { type: "button", class: "modal__close", "aria-label": "Cerrar" }, icon("close", 20));
  const [photo] = pet.photos;
  const titleId = `visit-request-title-${String(pet.id)}`;
  const dialog = h(
    "dialog",
    { class: "modal visit-request", "aria-labelledby": titleId },
    closeX,
    h(
      "div",
      { class: "visit-request__head" },
      photo ? h("img", { class: "visit-request__thumb", src: photo.url, alt: "" }) : null,
      h("div", {}, h("h2", { class: "modal__title", id: titleId }, `Solicitar visita a ${pet.name}`), h("p", { class: "muted" }, shelterName(pet.shelter.name, pet.shelter.logoUrl))),
    ),
    body,
  );
  close.addEventListener("click", () => dialog.close());
  closeX.addEventListener("click", () => dialog.close());
  // After a request the profile is drawn again, so its status block shows the new visit (flow 3).
  let sent = false;
  dialog.addEventListener("close", () => {
    if (sent) navigate(location.pathname, { replace: true });
  });

  const showSlots = (slots: AvailableSlot[]): void => {
    if (slots.length === 0) {
      body.replaceChildren(
        notice("info", "No hay franjas disponibles", "La protectora no tiene turnos libres con la antelación mínima. Vuelve a mirarlo más adelante."),
        h("div", { class: "dialog__actions" }, close),
      );
      return;
    }
    const message = h("div", {});
    const send = h("button", { type: "submit", class: "button button--primary" }, "Enviar solicitud");
    const facts = h("div", {});
    void visitFacts(pet).then((list) => facts.replaceChildren(list));
    const form = h(
      "form",
      { class: "visit-request__form" },
      facts,
      slotChoices(slots),
      message,
      h("div", { class: "dialog__actions" }, close, send),
    );
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const checked = form.querySelector<HTMLInputElement>('input[name="slot"]:checked');
      if (!checked) return;
      send.disabled = true;
      requestVisit({ petId: pet.id, slotId: Number(checked.value) }).then(
        ({ visit }) => {
          sent = true;
          const day = DAY.format(new Date(visit.startsAt));
          body.replaceChildren(
            notice("success", "Solicitud enviada"),
            h(
              "ul",
              { class: "visit-request__facts" },
              h("li", {}, `${day.charAt(0).toUpperCase()}${day.slice(1)}, de ${madridTime(visit.startsAt)} a ${madridTime(visit.endsAt)}.`),
              h("li", {}, `En ${visit.shelterAddress}.`),
              h("li", {}, "Te avisaremos cuando la protectora responda."),
              h("li", {}, "Ya puedes escribirle por el chat."),
            ),
            h(
              "div",
              { class: "dialog__actions" },
              h("a", { class: "button button--secondary", href: "/mensajes" }, "Ir al chat"),
              h("a", { class: "button button--primary", href: "/visitas" }, "Ver mis visitas"),
            ),
          );
        },
        (error: unknown) => {
          send.disabled = false;
          message.replaceChildren(notice("error", errorText(error, "No se ha podido enviar la solicitud.")));
        },
      );
    });
    body.replaceChildren(form);
    // Flow 3: the focus starts on the first slot, not on the whole dialog.
    form.querySelector<HTMLInputElement>('input[name="slot"]')?.focus();
  };

  open.addEventListener("click", () => {
    body.replaceChildren(h("p", { class: "muted" }, "Cargando franjas…"));
    dialog.showModal();
    getAvailableSlots(pet.id).then(
      ({ slots }) => {
        showSlots(slots);
      },
      (error: unknown) => {
        body.replaceChildren(notice("error", errorText(error, "No se han podido cargar las franjas.")), h("div", { class: "dialog__actions" }, close));
      },
    );
  });

  return h("div", { class: "visit-request__trigger" }, open, dialog);
}

interface SlotDialogOptions {
  title: string;
  /** How the current slot is introduced: "ahora" or "era". */
  when: string;
  emptyText: string;
  infoTitle: string;
  infoText: string;
  submitLabel: string;
  failText: string;
  loadSlots: () => Promise<AvailableSlotsResponse>;
  submit: (slotId: number) => Promise<VisitRequestResponse>;
}

/** A dialog to choose one of `loadSlots` for the visit's pet and send it with `submit`. */
function openSlotDialog(visit: AdopterVisit, options: SlotDialogOptions, onDone: () => void): void {
  const body = h("div", { class: "visit-request__body" });
  const close = h("button", { type: "button", class: "button button--secondary" }, "Cancelar");
  const dialog = h(
    "dialog",
    { class: "card dialog visit-request" },
    h("p", { class: "overline" }, options.title),
    h("h2", {}, visit.petName),
    h("p", { class: "muted" }, shelterName(visit.shelterName, visit.shelterLogoUrl), ` · ${options.when} el ${DAY.format(new Date(visit.startsAt))} a las ${madridTime(visit.startsAt)}`),
    body,
  );
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => dialog.remove());

  const showSlots = (slots: AvailableSlot[]): void => {
    if (slots.length === 0) {
      body.replaceChildren(notice("info", "No hay otras franjas disponibles", options.emptyText), h("div", { class: "dialog__actions" }, close));
      return;
    }
    const message = h("div", {});
    const send = h("button", { type: "submit", class: "button button--primary" }, options.submitLabel);
    const form = h(
      "form",
      { class: "visit-request__form" },
      slotChoices(slots),
      notice("info", options.infoTitle, options.infoText),
      message,
      h("div", { class: "dialog__actions" }, close, send),
    );
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const checked = form.querySelector<HTMLInputElement>('input[name="slot"]:checked');
      if (!checked) return;
      send.disabled = true;
      options.submit(Number(checked.value)).then(
        () => {
          dialog.close();
          onDone();
        },
        (error: unknown) => {
          send.disabled = false;
          message.replaceChildren(notice("error", errorText(error, options.failText)));
        },
      );
    });
    body.replaceChildren(form);
  };

  body.replaceChildren(h("p", { class: "muted" }, "Cargando franjas…"));
  document.body.append(dialog);
  dialog.showModal();
  options.loadSlots().then(({ slots }) => {
    showSlots(slots);
  }, (error: unknown) => {
    body.replaceChildren(notice("error", errorText(error, "No se han podido cargar las franjas.")), h("div", { class: "dialog__actions" }, close));
  });
}

/**
 * CU-51 · "Reprogramar" on the adopter's visit list: a dialog with the slots available for the
 * same pet (RN-194). On success the original is cancelled and a new request awaits the shelter
 * (RN-196); if the new slot is not valid, the original visit is kept and the error is shown.
 */
export function openRescheduleDialog(visit: AdopterVisit, onDone: () => void): void {
  openSlotDialog(
    visit,
    {
      title: "Reprogramar visita",
      when: "ahora",
      emptyText: "La protectora no tiene otros turnos libres con la antelación mínima. Tu visita actual se mantiene.",
      infoTitle: "Tu visita actual se cancelará y se enviará una solicitud nueva.",
      infoText: "La nueva visita queda pendiente de que la protectora la confirme.",
      submitLabel: "Reprogramar",
      failText: "No se ha podido reprogramar la visita. Tu visita actual se mantiene.",
      loadSlots: () => getAvailableSlots(visit.petId),
      submit: (slotId) => rescheduleVisit(visit.id, { slotId }),
    },
    onDone,
  );
}

/**
 * CU-23, RN-111 · "Elegir otro turno" on a confirmed visit voided because the shelter changed or
 * deleted its slot: the free slots for the same pet, also less than 48 h ahead. The new visit is
 * confirmed at once.
 */
export function openReplaceDialog(visit: AdopterVisit, onDone: () => void): void {
  openSlotDialog(
    visit,
    {
      title: "Elegir otro turno",
      when: "era",
      emptyText: "La protectora no tiene ahora otros turnos libres para esta mascota. Puedes volver a intentarlo más tarde.",
      infoTitle: "La nueva visita queda confirmada directamente.",
      infoText: "La protectora ya había confirmado tu visita anterior.",
      submitLabel: "Confirmar turno",
      failText: "No se ha podido elegir el turno.",
      loadSlots: () => getReplacementSlots(visit.id),
      submit: (slotId) => replaceVisit(visit.id, { slotId }),
    },
    onDone,
  );
}
