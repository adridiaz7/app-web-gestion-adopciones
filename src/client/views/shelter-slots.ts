import type { ShelterSlot, SlotRequest } from "../../shared/api.js";
import { currentUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { getRules } from "../api/rules.js";
import { createRecurringSlots, createSlot, deleteSlot, listSlots, updateSlot } from "../api/slots.js";
import { cancelVisitAsShelter, confirmVisit, registerNoShow, rejectVisit } from "../api/visits.js";
import { appLayout } from "../components/app-layout.js";
import { confirmDialog } from "../components/dialog.js";
import { navFor } from "../components/nav.js";
import { emptyState } from "../components/empty-state.js";
import { icon } from "../components/icons.js";
import { statusBadge } from "../components/status-badge.js";
import { notice } from "../components/notice.js";
import { validationNotice } from "../components/validation-notice.js";
import { cancelVisitDialog, noShowDialog, rejectVisitDialog } from "../components/visit-dialogs.js";
import { h, mount } from "../dom.js";
import { madridDate, madridTime, madridToIso } from "../madrid-time.js";
import { navigate } from "../router.js";

const VISIT_STATUS: Record<string, string> = {
  PENDING: "Pendiente",
  CONFIRMED: "Confirmada",
  REJECTED: "Rechazada",
  CANCELLED: "Cancelada",
  EXPIRED: "Caducada",
  VOIDED: "Anulada",
  COMPLETED: "Realizada",
  NO_SHOW: "No asistió",
};

/** CU-50: ISO order, Monday (1) to Sunday (7); the chips show the initial (flow 7). */
const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const WEEKDAY_INITIALS = ["L", "M", "X", "J", "V", "S", "D"];

const DAY = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** The fields of a slot (RN-78): day, start, end and places, in Madrid time. */
function slotFields(slot: ShelterSlot | null): HTMLElement {
  const input = (name: string, label: string, type: string, value: string, extra: Record<string, string> = {}) =>
    h("label", { class: "slot-form__field field" }, h("span", { class: "field__label-row" }, label), h("input", { name, type, value, required: true, ...extra }));
  return h(
    "div",
    { class: "slot-form__fields" },
    input("date", "Día", "date", slot ? madridDate(slot.startsAt) : ""),
    input("start", "Inicio", "time", slot ? madridTime(slot.startsAt) : ""),
    input("end", "Fin", "time", slot ? madridTime(slot.endsAt) : ""),
    input("capacity", "Plazas", "number", slot ? String(slot.capacity) : "1", { min: "1", step: "1" }),
  );
}

const PLACES_HINT = "Cuántas visitas puedes atender a la vez (cada una es un adoptante con una mascota).";

function readSlot(form: HTMLFormElement): SlotRequest {
  const value = (name: string) => form.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value ?? "";
  return {
    startsAt: madridToIso(value("date"), value("start")),
    endsAt: madridToIso(value("date"), value("end")),
    capacity: Number(value("capacity")),
  };
}

/** `minNoticeHours`: RN-87, from the configuration (T-61); null when it could not be read. */
function calendar(initial: ShelterSlot[], minNoticeHours: number | null): HTMLElement {
  let slots = initial;
  const root = h("div", {});
  const message = h("div", {});
  const fail = (error: unknown): void =>
    message.replaceChildren(notice("error", error instanceof ApiError ? error.message : "No se ha podido guardar el turno."));
  const sortSlots = (list: ShelterSlot[]) => [...list].sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  /** Reloads the calendar after answering or cancelling a visit. */
  const refresh = (text: string): void => {
    listSlots().then((res) => {
      slots = res.slots;
      message.replaceChildren(notice("success", text));
      draw();
    }, fail);
  };

  /** CU-24: confirm or reject a pending request; CU-25, RN-100: cancel a confirmed visit. */
  const visitActions = (v: ShelterSlot["visits"][number], slot: ShelterSlot): HTMLElement | null => {
    const button = (label: string) => h("button", { type: "button", class: "button button--small button--secondary" }, label);
    if (v.status === "PENDING") {
      // Flow 7: no orange in every visit.
      const confirm = h("button", { type: "button", class: "button button--small button--secondary button--icon" }, icon("check", 16), "Confirmar");
      const reject = button("Rechazar");
      confirm.addEventListener("click", () => {
        confirmVisit(v.id).then(() => {
          refresh("Visita confirmada. Hemos avisado al adoptante.");
        }, fail);
      });
      reject.addEventListener("click", () => {
        void rejectVisitDialog(v).then((reason) => {
          if (reason === null) return;
          rejectVisit(v.id, { reason }).then(() => {
            refresh("Solicitud rechazada. Hemos avisado al adoptante.");
          }, fail);
        });
      });
      return h("span", { class: "slot-card__actions" }, confirm, reject);
    }
    // CU-26, RN-105: once the visit has ended, the shelter can only mark a no-show (the server checks the deadline).
    if (v.status === "CONFIRMED" && new Date(slot.endsAt).getTime() <= Date.now()) {
      const noShow = button("Marcar ausencia");
      noShow.addEventListener("click", () => {
        void noShowDialog(v).then((ok) => {
          if (!ok) return;
          registerNoShow(v.id).then(() => {
            refresh("Anotado: no vino a la visita.");
          }, fail);
        });
      });
      return h("span", { class: "slot-card__actions" }, noShow);
    }
    if (v.status === "CONFIRMED") {
      const cancel = button("Cancelar visita");
      cancel.addEventListener("click", () => {
        void cancelVisitDialog(v).then((ok) => {
          if (!ok) return;
          cancelVisitAsShelter(v.id).then(() => {
            refresh("Visita cancelada. Hemos avisado al adoptante.");
          }, fail);
        });
      });
      return h("span", { class: "slot-card__actions" }, cancel);
    }
    return null;
  };

  const slotCard = (slot: ShelterSlot): HTMLElement => {
    const card = h("article", { class: "card slot-card" });
    const showView = (): void => {
      const edit = h("button", { type: "button", class: "button button--secondary button--small" }, "Modificar");
      const remove = h("button", { type: "button", class: "button button--secondary button--small" }, "Eliminar");
      const started = new Date(slot.startsAt).getTime() <= Date.now();
      edit.addEventListener("click", showEdit);
      remove.addEventListener("click", () => {
        const visits = slot.occupied === 1 ? "Su visita se anulará" : `Sus ${String(slot.occupied)} visitas se anularán`;
        // (The text below only mentions visits when there are some.)
        void confirmDialog({
          title: "¿Eliminar este turno?",
          body: `Turno del ${DAY.format(new Date(slot.startsAt))}, de ${madridTime(slot.startsAt)} a ${madridTime(slot.endsAt)}.${slot.occupied > 0 ? ` ${visits} y avisaremos a los adoptantes.` : " No tiene visitas."}`,
          confirmLabel: "Eliminar turno",
          cancelLabel: "Volver",
          tone: "danger",
        }).then((ok) => {
          if (!ok) return;
          deleteSlot(slot.id).then(() => {
            slots = slots.filter((s) => s.id !== slot.id);
            message.replaceChildren(notice("success", "Turno eliminado"));
            draw();
          }, fail);
        });
      });
      // Flow 7: what the places mean depends on when the slot is (RN-82, RN-87).
      const hoursAhead = (new Date(slot.startsAt).getTime() - Date.now()) / 3_600_000;
      const completed = slot.visits.filter((v) => v.status === "COMPLETED").length;
      const places = started
        ? completed === 1
          ? "1 visita realizada"
          : `${String(completed)} visitas realizadas`
        : minNoticeHours !== null && hoursAhead < minNoticeHours
          ? `${String(slot.occupied)} de ${String(slot.capacity)} plazas ocupadas · Ya no admite solicitudes nuevas`
          : `${String(slot.occupied)} de ${String(slot.capacity)} plazas ocupadas · ${String(slot.capacity - slot.occupied)} libres`;
      card.replaceChildren(
        h(
          "div",
          { class: "slot-card__head" },
          h("strong", {}, `${madridTime(slot.startsAt)} – ${madridTime(slot.endsAt)}`),
          h("span", { class: "muted" }, places),
          started
            ? h("span", { class: "muted slot-card__past" }, "Ya pasó: se guarda como historial")
            : h("span", { class: "slot-card__actions" }, edit, remove),
        ),
        slot.visits.length === 0
          ? h("p", { class: "muted slot-card__empty" }, "Sin visitas.")
          : h(
              "ul",
              { class: "slot-card__visits" },
              ...slot.visits.map((v) =>
                h(
                  "li",
                  { class: "slot-card__visit" },
                  h("span", {}, h("strong", {}, v.petName), ` · ${v.adopterName}`),
                  statusBadge("visit", v.status, VISIT_STATUS[v.status] ?? v.status),
                  visitActions(v, slot),
                ),
              ),
            ),
      );
    };
    const showEdit = (): void => {
      const cancel = h("button", { type: "button", class: "button button--secondary button--small" }, "Cancelar");
      const editMessage = h("div", { "aria-live": "polite" });
      const form = h(
        "form",
        { class: "slot-form" },
        slotFields(slot),
        // Flow 7: the warning only when the slot has visits.
        slot.visits.length > 0
          ? h("p", { class: "muted" }, "Si cambias el día o el horario, sus visitas se anularán y se invitará a los adoptantes a elegir otro turno.")
          : null,
        editMessage,
        h("div", { class: "slot-card__actions" }, cancel, h("button", { type: "submit", class: "button button--secondary button--small" }, "Guardar")),
      );
      cancel.addEventListener("click", showView);
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        updateSlot(slot.id, readSlot(form)).then(
          (res) => {
            slots = slots.map((s) => (s.id === slot.id ? res.slot : s));
            message.replaceChildren(notice("success", "Turno modificado"));
            draw();
          },
          // Flow 7: the error next to the card being edited, not at the top.
          (error: unknown) => editMessage.replaceChildren(notice("error", error instanceof ApiError ? error.message : "No se ha podido guardar el turno.")),
        );
      });
      card.replaceChildren(form);
      form.querySelector<HTMLInputElement>("input")?.focus();
    };
    showView();
    return card;
  };

  // Flow 7: the visible button is outside the forms; this one keeps Intro submitting them.
  const enterSubmits = (): HTMLElement => h("button", { type: "submit", hidden: true }, "Publicar");
  const createForm = h("form", { class: "slot-form" }, slotFields(null), h("p", { class: "field__hint" }, PLACES_HINT), enterSubmits());
  createForm.addEventListener("submit", (event) => {
    event.preventDefault();
    createSlot(readSlot(createForm)).then((res) => {
      slots = [...slots, res.slot];
      message.replaceChildren(notice("success", "Turno creado"));
      draw();
    }, fail);
  });

  const fieldOf = (name: string, label: string, type: string, extra: Record<string, string> = {}): HTMLElement =>
    h("label", { class: "slot-form__field field" }, h("span", { class: "field__label-row" }, label), h("input", { name, type, required: true, ...extra }));
  const recurringForm = h(
    "form",
    { class: "slot-form" },
    h(
      "div",
      { class: "slot-form__fields" },
      fieldOf("startDate", "Desde", "date"),
      fieldOf("endDate", "Hasta", "date"),
      fieldOf("start", "Inicio", "time"),
      fieldOf("end", "Fin", "time"),
      fieldOf("capacity", "Plazas", "number", { value: "1", min: "1", step: "1" }),
    ),
    h(
      "fieldset",
      { class: "slot-form__weekdays" },
      h("legend", { class: "field__label-row" }, "Días de la semana"),
      h(
        "div",
        { class: "chips" },
        ...WEEKDAYS.map((label, index) =>
          h(
            "label",
            { class: "chip chip--day", title: label },
            h("input", { type: "checkbox", class: "chip__input", name: "weekday", value: String(index + 1), "aria-label": label }),
            h("span", { "aria-hidden": "true" }, WEEKDAY_INITIALS[index] ?? ""),
          ),
        ),
      ),
    ),
    h("p", { class: "field__hint" }, `${PLACES_HINT} Se crea un turno por cada día, dentro del rango máximo permitido; los que choquen con uno que ya tienes no se crean.`),
    enterSubmits(),
  );
  recurringForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = (name: string) => recurringForm.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value ?? "";
    const weekdays = [...recurringForm.querySelectorAll<HTMLInputElement>('input[name="weekday"]:checked')].map((input) => Number(input.value));
    createRecurringSlots({
      startDate: value("startDate"),
      endDate: value("endDate"),
      weekdays,
      startTime: value("start"),
      endTime: value("end"),
      capacity: Number(value("capacity")),
    }).then((res) => {
      slots = [...slots, ...res.slots];
      const created = res.slots.length === 1 ? "Se ha creado 1 turno" : `Se han creado ${String(res.slots.length)} turnos`;
      message.replaceChildren(
        res.skipped.length === 0
          ? notice("success", created)
          : notice(
              "warning",
              created,
              `No se han creado estos, porque chocan con turnos que ya tienes: ${res.skipped
                .map((slot) => `${DAY.format(new Date(slot.startsAt))} (${madridTime(slot.startsAt)} – ${madridTime(slot.endsAt)})`)
                .join("; ")}.`,
            ),
      );
      draw();
    }, fail);
  });
  // Flow 7: one "Publicar turnos" card, with "Un día" or "Repetir varios días" and one button.
  const modeChoice = (value: string, label: string, isChecked: boolean): HTMLElement =>
    h("label", { class: "chip" }, h("input", { type: "radio", class: "chip__input", name: "slot-mode", value, checked: isChecked }), h("span", {}, label));
  const modes = h("div", { class: "chips", role: "radiogroup", "aria-label": "Cómo publicar" }, modeChoice("one", "Un día", true), modeChoice("many", "Repetir varios días", false));
  recurringForm.hidden = true;
  const publish = h("button", { type: "button", class: "button button--primary" }, "Publicar turno");
  const preview = h("p", { class: "muted slot-preview", "aria-live": "polite" });
  const countDays = (): number => {
    const value = (name: string) => recurringForm.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value ?? "";
    const days = new Set([...recurringForm.querySelectorAll<HTMLInputElement>('input[name="weekday"]:checked')].map((input) => Number(input.value)));
    const [from, to] = [value("startDate"), value("endDate")];
    if (!from || !to || days.size === 0) return 0;
    let n = 0;
    for (let d = new Date(`${from}T12:00:00Z`); d <= new Date(`${to}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
      if (days.has(((d.getUTCDay() + 6) % 7) + 1)) n++;
    }
    return n;
  };
  const updatePreview = (): void => {
    const n = countDays();
    preview.textContent = n === 0 ? "" : n === 1 ? "Se creará 1 turno." : `Se crearán ${String(n)} turnos.`;
  };
  recurringForm.addEventListener("change", updatePreview);
  recurringForm.addEventListener("input", updatePreview);
  modes.addEventListener("change", () => {
    const many = modes.querySelector<HTMLInputElement>('input[value="many"]')?.checked ?? false;
    createForm.hidden = many;
    recurringForm.hidden = !many;
    publish.textContent = many ? "Publicar turnos" : "Publicar turno";
    preview.hidden = !many;
  });
  publish.addEventListener("click", () => {
    (recurringForm.hidden ? createForm : recurringForm).requestSubmit();
  });
  const recurring = h(
    "section",
    { class: "card slot-publish", "aria-labelledby": "slot-publish-title" },
    h("h2", { class: "slot-publish__title", id: "slot-publish-title" }, "Publicar turnos"),
    modes,
    createForm,
    recurringForm,
    h("div", { class: "form__submit-row" }, publish, preview),
  );

  const list = h("div", { class: "slot-days" });
  const draw = (): void => {
    const ordered = sortSlots(slots);
    if (ordered.length === 0) {
      list.replaceChildren(
        emptyState({
          illustration: "clock",
          title: "Todavía no has creado turnos de visita",
          text: "Los turnos son los huecos en los que los adoptantes pueden venir a conocer a tus mascotas. Crea el primero con el formulario de arriba.",
        }),
      );
      return;
    }
    const days = new Map<string, ShelterSlot[]>();
    for (const slot of ordered) {
      const key = madridDate(slot.startsAt);
      days.set(key, [...(days.get(key) ?? []), slot]);
    }
    // Flow 7: the agenda starts with what is coming, the day as a title; the past stays folded.
    const now = Date.now();
    const dayGroups = [...days.values()];
    const isPast = (daySlots: ShelterSlot[]): boolean => daySlots.every((slot) => new Date(slot.endsAt).getTime() <= now);
    const daySection = (daySlots: ShelterSlot[]): HTMLElement => {
      const label = DAY.format(new Date(daySlots[0]?.startsAt ?? ""));
      return h("section", { class: "slot-day" }, h("h3", { class: "slot-day__title" }, `${label.charAt(0).toUpperCase()}${label.slice(1)}`), ...daySlots.map(slotCard));
    };
    const coming = dayGroups.filter((group) => !isPast(group));
    const past = dayGroups.filter(isPast).reverse();
    list.replaceChildren(
      h("h2", { class: "inbox-section" }, icon("calendar", 20), "Próximos"),
      ...(coming.length === 0 ? [h("p", { class: "muted" }, "No tienes turnos próximos. Publica alguno con el formulario de arriba.")] : coming.map(daySection)),
      ...(past.length === 0
        ? []
        : [h("details", { class: "slot-history" }, h("summary", { class: "discards__toggle" }, h("span", { class: "discards__title" }, "Turnos pasados"), h("span", { class: "section-title__count" }, ` (${String(past.length)} días)`)), ...past.map(daySection))]),
    );
  };

  draw();
  root.append(message, recurring, list);
  return root;
}

/** CU-18, CU-19, CU-20, CU-50, CU-24, CU-25 · /protectora/turnos */
export async function renderShelterSlots(root: HTMLElement): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  if (user.role !== "SHELTER") {
    navigate("/inicio", { replace: true });
    return;
  }

  let content: Node;
  try {
    const [{ slots }, rules] = await Promise.all([listSlots(), getRules().catch(() => null)]);
    content = calendar(slots, rules?.visitMinNoticeHours ?? null);
  } catch (error) {
    content = notice("error", error instanceof ApiError ? error.message : "No se han podido cargar los turnos.");
  }

  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("h1", { class: "display" }, "Turnos de visita"),
      h("p", { class: "page-lead" }, "Publica los huecos en los que los adoptantes pueden venir a conocer a tus mascotas."),
      // RN-22
      ...validationNotice(user),
      content,
    ]),
  );
}
