import type { AdopterVisit, AvailableSlot, AvailableSlotsResponse, PetProfile, VisitRequestResponse } from "../../shared/api.js";
import { ApiError } from "../api/client.js";
import { getRules } from "../api/rules.js";
import { getShelterPage } from "../api/shelters.js";
import { getAvailableSlots, getReplacementSlots, replaceVisit, requestVisit, rescheduleVisit } from "../api/visits.js";
import { h, svg } from "../dom.js";
import { madridTime } from "../madrid-time.js";
import { slotWeeks, weekLabel } from "../slot-weeks.js";
import { navigate } from "../router.js";
import { icon } from "./icons.js";
import { notice } from "./notice.js";
import { shelterName } from "./shelter-avatar.js";

const DAY = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "long", day: "numeric", month: "long" });

const placesLabel = (n: number): string => (n === 1 ? "1 plaza libre" : `${String(n)} plazas libres`);
const errorText = (error: unknown, fallback: string): string => (error instanceof ApiError ? error.message : fallback);

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const turnsLabel = (n: number): string => (n === 1 ? "1 turno" : `${String(n)} turnos`);
/** A Madrid calendar day ("2026-12-02") at noon, so formatting it never slips to another day. */
const dayInstant = (date: string): Date => new Date(`${date}T12:00:00Z`);

/** A thin chevron for the week arrows, in SVG like the rest of the icons. */
function chevron(direction: "left" | "right"): SVGElement {
  return svg(
    "svg",
    { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" },
    svg("path", { d: direction === "left" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6" }),
  );
}

/**
 * T-47 (mockup app-adoptante/05, 30/11/2026): the available slots (RN-194) by week. The arrows
 * change the week, a day shows its slots, and the slots are radio buttons as before, so the
 * form reads the chosen one the same way. The chosen day and slot are in sky, like every
 * selection; the orange stays for "Enviar".
 */
function slotPicker(slots: AvailableSlot[]): HTMLElement {
  const weeks = slotWeeks(slots);
  let week = 0;
  const firstDayWithSlots = (index: number): string | null => weeks[index]?.days.find((d) => d.slots.length > 0)?.date ?? null;
  let selected = firstDayWithSlots(0);

  const prev = h("button", { type: "button", class: "slot-week__arrow", "aria-label": "Semana anterior" }, chevron("left"));
  const next = h("button", { type: "button", class: "slot-week__arrow", "aria-label": "Semana siguiente" }, chevron("right"));
  const label = h("p", { class: "slot-week__label", "aria-live": "polite" });
  const days = h("div", { class: "week-days", role: "group", "aria-label": "Días de la semana" });
  const list = h("fieldset", { class: "visit-slots" });

  const draw = (): void => {
    const current = weeks[week];
    if (!current) return;
    label.textContent = weekLabel(current.days[0]?.date ?? "");
    prev.disabled = week === 0;
    next.disabled = week === weeks.length - 1;
    days.replaceChildren(
      ...current.days.map((day, index) => {
        const tile = h(
          "button",
          {
            type: "button",
            class: "week-day",
            "aria-pressed": day.date === selected ? "true" : "false",
            "aria-label": `${DAY.format(dayInstant(day.date))}: ${day.slots.length === 0 ? "sin turnos" : turnsLabel(day.slots.length)}`,
            disabled: day.slots.length === 0,
          },
          h("span", { class: "week-day__weekday" }, WEEKDAYS[index] ?? ""),
          h("span", { class: "week-day__number" }, String(dayInstant(day.date).getUTCDate())),
          h("span", { class: "week-day__count" }, day.slots.length === 0 ? "—" : turnsLabel(day.slots.length)),
        );
        tile.addEventListener("click", () => {
          selected = day.date;
          draw();
          list.querySelector<HTMLInputElement>('input[name="slot"]')?.focus();
        });
        return tile;
      }),
    );
    const day = current.days.find((d) => d.date === selected);
    list.replaceChildren(
      h("legend", { class: "visit-slots__legend" }, day ? `Franjas del ${DAY.format(dayInstant(day.date))}` : "Franjas"),
      ...(day && day.slots.length > 0
        ? day.slots.map((slot) =>
            h(
              "label",
              { class: "visit-slot" },
              h("input", { type: "radio", name: "slot", value: String(slot.id), required: true }),
              h("strong", {}, `${madridTime(slot.startsAt)} – ${madridTime(slot.endsAt)}`),
              h("span", { class: "muted" }, placesLabel(slot.freePlaces)),
            ),
          )
        : [h("p", { class: "muted" }, "Esta semana no hay turnos libres. Prueba con otra semana.")]),
    );
  };
  const goTo = (index: number): void => {
    week = index;
    selected = firstDayWithSlots(week);
    draw();
  };
  // At the first or last week the pressed arrow turns disabled: the focus goes to the chosen day.
  const keepFocus = (arrow: HTMLButtonElement): void => {
    if (arrow.disabled) days.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
  };
  prev.addEventListener("click", () => {
    goTo(week - 1);
    keepFocus(prev);
  });
  next.addEventListener("click", () => {
    goTo(week + 1);
    keepFocus(next);
  });
  draw();

  return h("div", { class: "slot-picker" }, h("div", { class: "slot-week" }, prev, label, next), days, list);
}

/** Flow 3, T-61: the deadlines that apply, from the configuration, as one notice (mockup 05). */
async function visitRules(): Promise<HTMLElement> {
  const rules = await getRules().catch(() => null);
  return rules
    ? notice("info", `Te enseñamos los turnos con al menos ${String(rules.visitMinNoticeHours)} h de margen.`, `La protectora tiene ${String(rules.visitResponseDeadlineHours)} h para contestarte; si no lo hace, la solicitud se anula sola y puedes pedir otra.`)
    : notice("info", "Te enseñamos los turnos con plaza y con margen para que la protectora te conteste.", "Si no te contesta a tiempo, la solicitud se anula sola y puedes pedir otra.");
}

/**
 * CU-23 · "Solicitar visita" on a pet's profile: a button that opens a dialog with the slots
 * available for that pet (RN-194) and sends the request.
 */
export function visitRequestButton(pet: PetProfile): HTMLElement {
  const open = h("button", { type: "button", class: "button button--primary" }, icon("calendar", 18), "Solicitar visita");
  const body = h("div", { class: "visit-request__body" });
  // 30/11/2026: the dialog closes with its X (and Esc); there is no "Cancelar" button.
  const closeX = h("button", { type: "button", class: "modal__close", "aria-label": "Cerrar" }, icon("close", 20));
  const where = h("p", { class: "visit-request__where muted" });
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
    where,
    body,
  );
  closeX.addEventListener("click", () => dialog.close());
  // After a request the profile is drawn again, so its status block shows the new visit (flow 3).
  let sent = false;
  dialog.addEventListener("close", () => {
    if (sent) navigate(location.pathname, { replace: true });
  });

  const showSlots = (slots: AvailableSlot[]): void => {
    if (slots.length === 0) {
      body.replaceChildren(
        notice("info", "No hay turnos libres", "Esta protectora no tiene turnos libres ahora mismo. Vuelve a mirarlo en unos días."),
      );
      return;
    }
    const message = h("div", {});
    const send = h("button", { type: "submit", class: "button button--primary" }, "Enviar solicitud");
    const rules = h("div", {});
    void visitRules().then((box) => rules.replaceChildren(box));
    const form = h(
      "form",
      { class: "visit-request__form" },
      slotPicker(slots),
      rules,
      message,
      h("div", { class: "visit-request__actions" }, send),
    );
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const checked = form.querySelector<HTMLInputElement>('input[name="slot"]:checked');
      // A week with no slots has no radio to require: say what is missing instead of doing nothing.
      if (!checked) {
        message.replaceChildren(notice("warning", "Elige un día y un turno."));
        return;
      }
      send.disabled = true;
      requestVisit({ petId: pet.id, slotId: Number(checked.value) }).then(
        ({ visit, conversationId }) => {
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
              // 08/12/2026: straight to this shelter's conversation, not to the list.
              h("a", { class: "button button--secondary", href: conversationId === undefined ? "/mensajes" : `/mensajes?c=${String(conversationId)}` }, "Ir al chat"),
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
    body.replaceChildren(h("p", { class: "muted" }, "Cargando turnos…"));
    dialog.showModal();
    // RN-193: the visit is at the shelter's address (asked for on opening; the line stays hidden if it fails).
    where.hidden = true;
    void getShelterPage(pet.shelter.id).then(
      (page) => {
        where.textContent = `La visita es en la protectora: ${page.shelter.address}, ${page.shelter.locality}.`;
        where.hidden = false;
      },
      () => undefined,
    );
    getAvailableSlots(pet.id).then(
      ({ slots }) => {
        showSlots(slots);
      },
      (error: unknown) => {
        body.replaceChildren(notice("error", errorText(error, "No hemos podido cargar los turnos. Prueba otra vez en un momento.")));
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
  // 30/11/2026: the same shape as "Solicitar visita": photo, title, shelter, and the X to close.
  const closeX = h("button", { type: "button", class: "modal__close", "aria-label": "Cerrar" }, icon("close", 20));
  const titleId = `slot-dialog-title-${String(visit.id)}`;
  const dialog = h(
    "dialog",
    { class: "modal visit-request", "aria-labelledby": titleId },
    closeX,
    h(
      "div",
      { class: "visit-request__head" },
      visit.photoUrl ? h("img", { class: "visit-request__thumb", src: visit.photoUrl, alt: "" }) : null,
      h("div", {}, h("h2", { class: "modal__title", id: titleId }, `${options.title}: ${visit.petName}`), h("p", { class: "muted" }, shelterName(visit.shelterName, visit.shelterLogoUrl))),
    ),
    h("p", { class: "visit-request__where muted" }, `Tu visita ${options.when} el ${DAY.format(new Date(visit.startsAt))} a las ${madridTime(visit.startsAt)}.`),
    body,
  );
  closeX.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => dialog.remove());

  const showSlots = (slots: AvailableSlot[]): void => {
    if (slots.length === 0) {
      body.replaceChildren(notice("info", "No hay otros turnos libres", options.emptyText));
      return;
    }
    const message = h("div", {});
    const send = h("button", { type: "submit", class: "button button--primary" }, options.submitLabel);
    const form = h(
      "form",
      { class: "visit-request__form" },
      slotPicker(slots),
      notice("info", options.infoTitle, options.infoText),
      message,
      h("div", { class: "visit-request__actions" }, send),
    );
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const checked = form.querySelector<HTMLInputElement>('input[name="slot"]:checked');
      // A week with no slots has no radio to require: say what is missing instead of doing nothing.
      if (!checked) {
        message.replaceChildren(notice("warning", "Elige un día y un turno."));
        return;
      }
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
    form.querySelector<HTMLInputElement>('input[name="slot"]')?.focus();
  };

  body.replaceChildren(h("p", { class: "muted" }, "Cargando turnos…"));
  document.body.append(dialog);
  dialog.showModal();
  options.loadSlots().then(({ slots }) => {
    showSlots(slots);
  }, (error: unknown) => {
    body.replaceChildren(notice("error", errorText(error, "No hemos podido cargar los turnos. Prueba otra vez en un momento.")));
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
      when: "es",
      emptyText: "Esta protectora no tiene otros turnos libres ahora mismo. Tu visita sigue como estaba.",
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
