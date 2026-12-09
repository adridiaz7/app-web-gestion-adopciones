import type { BreedsResponse, ShelterAdoptionHistoryItem, PetDataRequest, PetStatus, ShelterPet, ShelterPetListItem, UnlistPetRequest, UnlistReason } from "../../shared/api.js";
import { currentUser, type SessionUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { ageLabel } from "../age.js";
import { listShelterAdoptionHistory, returnAdoption } from "../api/adoptions.js";
import { dayMonthIn, groupByYear, historySummary } from "../adoption-history.js";
import { petsTabs, type PetsTab } from "../components/pets-tabs.js";
import { returnAdoptionDialog } from "../components/return-adoption-dialog.js";
import { createPet, getBreeds, getMyPet, listMyPets, reactivatePet, unlistPet, updatePet } from "../api/pets.js";
import { appLayout } from "../components/app-layout.js";
import { confirmDialog } from "../components/dialog.js";
import { checked, field, onSubmit, submitButton, textValue } from "../components/form.js";
import { navFor } from "../components/nav.js";
import { comboboxField } from "../components/province-combobox.js";
import { emptyState } from "../components/empty-state.js";
import { icon } from "../components/icons.js";
import { notice } from "../components/notice.js";
import { h, mount } from "../dom.js";
import { petPhotosSection } from "../components/pet-photos.js";
import { petThumb } from "../components/pet-thumb.js";
import { validationNotice } from "../components/validation-notice.js";
import { pluralEs } from "../plural.js";
import { navigate, type RouteParams } from "../router.js";
import { pendingRequestsLabel } from "../shelter-status.js";
import { statusBadge } from "../components/status-badge.js";

const STATUS_LABELS: Record<PetStatus, string> = {
  AVAILABLE: "Disponible",
  RESERVED: "Reservada",
  ADOPTED: "Adoptada",
  UNLISTED: "De baja",
};

/** RN-62: the reasons for unlisting a pet. */
const UNLIST_REASONS: Record<UnlistReason, string> = {
  DECEASED: "Fallecimiento",
  TRANSFERRED: "Traslado",
  TREATMENT: "Tratamiento",
  FOSTER: "Acogida",
  ERROR: "Ficha creada por error",
  OTHER: "Otro",
  REMOVED_BY_ADMIN: "Retirada por el administrador",
};

const statusText = (pet: ShelterPet): string =>
  pet.unlistReason ? `${STATUS_LABELS[pet.status]} · ${UNLIST_REASONS[pet.unlistReason]}` : STATUS_LABELS[pet.status];

/**
 * CU-17: unlist an available pet choosing a reason (RN-61, RN-62), or reactivate an unlisted
 * one unless the administrator removed it (RN-63, RN-64). `onChange` reloads the page.
 */
function petStatusSection(pet: ShelterPet, onChange: () => void): HTMLElement {
  const message = h("div", {});
  // Flow 7: a quiet zone at the end of the page.
  const section = h("section", { class: "card pet-status" }, h("h2", { class: "pet-status__title" }, pet.status === "UNLISTED" ? "Reactivar la ficha" : "Retirar la ficha"));
  const fail = (error: unknown, fallback: string): void => {
    message.replaceChildren(notice("error", error instanceof ApiError ? error.message : fallback));
  };

  if (pet.status === "AVAILABLE") {
    const reasons = (Object.keys(UNLIST_REASONS) as UnlistReason[]).filter((reason) => reason !== "REMOVED_BY_ADMIN");
    const select = h(
      "select",
      { name: "reason", required: true },
      h("option", { value: "", hidden: true }, "Elige el motivo"),
      ...reasons.map((reason) => h("option", { value: reason }, UNLIST_REASONS[reason])),
    );
    const button = h("button", { type: "submit", class: "button button--danger" }, "Dar de baja");
    const form = h("form", { class: "pet-status__form" }, h("label", { class: "field" }, "Motivo de la baja", select), button);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!select.value) return;
      const reason = select.value as UnlistPetRequest["reason"];
      void confirmDialog({
        title: `¿Dar de baja a ${pet.name}?`,
        body: `Motivo: ${UNLIST_REASONS[reason]}. Su ficha dejará de verse, sus visitas y solicitudes de adopción abiertas se anularán y avisaremos a los adoptantes.`,
        confirmLabel: "Dar de baja",
        cancelLabel: "Volver",
        tone: "danger",
      }).then((ok) => {
        if (!ok) return;
        button.disabled = true;
        unlistPet(pet.id, { reason }).then(onChange, (error: unknown) => {
          button.disabled = false;
          fail(error, "No se ha podido dar de baja la mascota.");
        });
      });
    });
    section.append(
      h("p", { class: "muted" }, "La baja oculta la ficha a los adoptantes. Podrás reactivarla más adelante."),
      form,
    );
  } else if (pet.status === "UNLISTED" && pet.unlistReason !== "REMOVED_BY_ADMIN") {
    // One orange per screen: "Guardar cambios" already has it.
    const button = h("button", { type: "button", class: "button button--secondary" }, "Reactivar");
    button.addEventListener("click", () => {
      button.disabled = true;
      reactivatePet(pet.id).then(onChange, (error: unknown) => {
        button.disabled = false;
        fail(error, "No se ha podido reactivar la mascota.");
      });
    });
    section.append(
      h("p", {}, `De baja por: ${UNLIST_REASONS[pet.unlistReason ?? "OTHER"]}. Al reactivarla volverá a estar disponible y avisaremos a los adoptantes cuyas visitas o solicitudes se anularon.`),
      button,
    );
  } else if (pet.status === "UNLISTED") {
    section.append(notice("info", "El equipo de Lagun ha retirado esta mascota.", "Por eso no puedes volver a publicarla desde aquí."));
  } else if (pet.status === "RESERVED") {
    section.append(h("p", { class: "muted" }, "Está reservada. Para darla de baja, primero cancela la adopción aprobada."));
  } else {
    section.append(h("p", { class: "muted" }, "Ya ha sido adoptada."));
  }
  section.append(message);
  return section;
}

/** Only shelters: anyone else is sent away. Returns the user, or null after redirecting. */
async function shelterOnly(): Promise<SessionUser | null> {
  const user = await currentUser();
  if (!user) navigate("/iniciar-sesion", { replace: true });
  else if (user.role !== "SHELTER") navigate("/inicio", { replace: true });
  return user?.role === "SHELTER" ? user : null;
}

/** The title, the main action and the tabs, the same on both tabs of "Mis mascotas". */
function petsHeader(current: PetsTab): Node[] {
  return [
    h(
      "div",
      { class: "page-title" },
      h("h1", { class: "display" }, "Mis mascotas"),
      h("a", { class: "button button--primary", href: "/protectora/mascotas/nueva" }, "Dar de alta una mascota"),
    ),
    petsTabs(current),
  ];
}

/** CU-14 · /protectora/mascotas */
export async function renderMyPets(root: HTMLElement): Promise<void> {
  const user = await shelterOnly();
  if (!user) return;

  let content: Node;
  let summary: Node | null = null;
  try {
    const { pets: all } = await listMyPets();
    // Flow 7: first what needs attention: adoption requests, then pets without photos.
    const weight = (pet: ShelterPetListItem): number => (pet.pendingAdoptions > 0 ? 0 : pet.status === "AVAILABLE" && !pet.photoUrl ? 1 : 2);
    const pets = [...all].sort((a, b) => weight(a) - weight(b));
    const available = all.filter((pet) => pet.status === "AVAILABLE").length;
    summary =
      all.length > 0
        ? h("p", { class: "gallery-count" }, `${String(all.length)} ${all.length === 1 ? "mascota" : "mascotas"} · ${String(available)} ${available === 1 ? "disponible" : "disponibles"}`)
        : null;
    content =
      pets.length === 0
        ? emptyState({
            illustration: "paw",
            title: "Todavía no has dado de alta ninguna mascota",
            text: "Crea su ficha con sus datos y después añade sus fotos. Así los adoptantes podrán empezar a conocerla.",
            // The page title already carries the primary button.
            secondary: { label: "Dar de alta la primera", href: "/protectora/mascotas/nueva" },
          })
        : h(
            "div",
            { class: "pet-list" },
            ...pets.map((pet) => {
              // CU-28: a pet with pending adoption requests links to the comparison of its candidates.
              const requests = pendingRequestsLabel(pet.pendingAdoptions);
              return h(
                "article",
                { class: "card pet-row pet-row--thumb" },
                petThumb(pet.photoUrl),
                h(
                  "div",
                  {},
                  h("a", { class: "pet-row__name", href: `/protectora/mascotas/${String(pet.id)}` }, pet.name),
                  h("p", { class: "muted pet-row__meta" }, `${pet.speciesName} · ${ageLabel(pet.birthDate)}`),
                ),
                requests
                  ? h("a", { class: "pet-row__requests", href: `/protectora/mascotas/${String(pet.id)}/candidatos` }, requests)
                  : pet.status === "AVAILABLE" && !pet.photoUrl
                    ? h("span", { class: "badge badge--warning badge--icon" }, icon("alert", 14), "Sin fotos: añade al menos una")
                    : h("span", {}),
                statusBadge("pet", pet.status, statusText(pet)),
              );
            }),
          );
  } catch (error) {
    content = notice("error", error instanceof ApiError ? error.message : "No se han podido cargar tus mascotas.");
  }

  mount(
    root,
    appLayout(user, navFor(user.role), [
      ...petsHeader("pets"),
      // RN-22
      ...validationNotice(user),
      ...(summary ? [summary] : []),
      content,
    ]),
  );
}

const DAY_MONTH = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "short" });
const dayMonth = (iso: string): string => DAY_MONTH.format(new Date(iso)).replace(".", "");

/** A success notice to show once the history has been drawn again after a return. */
let historyFlash: HTMLElement | null = null;

/** T-64: one adoption of the history: the pet, who took it and when, its state and, if delivered, the way to register a return. */
function historyRow(adoption: ShelterAdoptionHistoryItem, year: number, onReturn: () => void): HTMLElement {
  const returned = adoption.status === "RETURNED";
  const button = h("button", { type: "button", class: "button button--small button--secondary", "aria-label": `Registrar devolución de ${adoption.petName}` }, "Registrar devolución");
  button.addEventListener("click", onReturn);
  return h(
    "article",
    { class: "card pet-row pet-row--thumb pet-row--history" },
    petThumb(adoption.photoUrl),
    h(
      "div",
      {},
      h("a", { class: "pet-row__name", href: `/protectora/mascotas/${String(adoption.petId)}` }, adoption.petName),
      h(
        "p",
        { class: "muted pet-row__meta" },
        h("a", { href: `/protectora/adoptantes/${String(adoption.adopterId)}` }, adoption.adopterName),
        ` · ${dayMonth(adoption.deliveredAt)}`,
      ),
      returned && adoption.returnedAt ? h("p", { class: "pet-row__meta" }, `Devuelta el ${dayMonthIn(adoption.returnedAt, year)}: ${adoption.returnReason ?? ""}`) : "",
    ),
    statusBadge("adoption", adoption.status, returned ? "Devuelta" : "Entregada"),
    returned ? h("span", {}) : button,
  );
}

/** T-64, CU-22, CU-32 · /protectora/mascotas/adopciones: the history of the shelter's adoptions. */
export async function renderMyAdoptions(root: HTMLElement): Promise<void> {
  const user = await shelterOnly();
  if (!user) return;

  const message = h("div", { "aria-live": "polite" }, historyFlash);
  historyFlash = null;
  const fail = (error: unknown): void => {
    message.replaceChildren(notice("error", error instanceof ApiError ? error.message : "No se ha podido guardar."));
  };

  let content: Node[];
  try {
    const { adoptions } = await listShelterAdoptionHistory();
    content =
      adoptions.length === 0
        ? [
            emptyState({
              illustration: "heart",
              title: "Aún no hay adopciones",
              text: "Aquí aparecerán las mascotas que encuentren hogar con tu protectora, con quién se fueron y cuándo.",
            }),
          ]
        : [
            h("p", { class: "gallery-count" }, historySummary(adoptions)),
            ...groupByYear(adoptions).flatMap(({ year, items }) => [
              h("h2", { class: "history-year" }, String(year)),
              h(
                "div",
                { class: "pet-list" },
                ...items.map((adoption) =>
                  historyRow(adoption, year, () => {
                    // RN-131: a return needs its reason (the dialog and the server check it).
                    void returnAdoptionDialog(adoption.petName).then((reason) => {
                      if (reason === null) return;
                      returnAdoption(adoption.id, { reason }).then(() => {
                        historyFlash = notice("success", "Anotado: la mascota ha vuelto con vosotros.");
                        void renderMyAdoptions(root);
                      }, fail);
                    });
                  }),
                ),
              ),
            ]),
          ];
  } catch (error) {
    content = [notice("error", error instanceof ApiError ? error.message : "No se ha podido cargar el historial de adopciones.")];
  }

  mount(root, appLayout(user, navFor(user.role), [...petsHeader("adoptions"), ...validationNotice(user), message, ...content]));
}

function radioGroup(name: string, legend: string, choices: [string, string][], value: string | undefined): HTMLElement {
  return h(
    "fieldset",
    { class: "field radio-group", "data-field": name },
    h("legend", {}, legend),
    h(
      "div",
      { class: "radio-group__options" },
      ...choices.map(([optionValue, label]) =>
        h("label", { class: "checkbox" }, h("input", { type: "radio", name, value: optionValue, checked: optionValue === value }), label),
      ),
    ),
    h("p", { class: "field__error" }),
  );
}

function checkbox(name: string, label: string, isChecked: boolean): HTMLElement {
  return h("label", { class: "checkbox" }, h("input", { type: "checkbox", name, checked: isChecked }), h("span", {}, label));
}

function petForm(catalogue: BreedsResponse, pet: ShelterPet | null, save: (data: PetDataRequest) => Promise<void>): HTMLFormElement {
  // Flow 7: species as radios and the breed filtered by species, with "Mestizo / Desconocida" first.
  const currentSpecies = pet ? catalogue.species.find((s) => s.breeds.some((b) => b.id === pet.breedId)) : catalogue.species[0];
  const speciesGroup = radioGroup(
    "speciesId",
    "Especie",
    catalogue.species.map((s) => [String(s.id), s.name]),
    currentSpecies ? String(currentSpecies.id) : undefined,
  );
  // 1/12/2026: a long list, so it filters as you type (the same box as the provinces).
  const breedBox = comboboxField("breedId", "Raza", [], { placeholder: "Escribe o elige una raza", emptyText: "Ninguna raza con ese nombre", sort: false });
  const breed = breedBox.element;
  const fillBreeds = (speciesId: string): void => {
    const species = catalogue.species.find((s) => String(s.id) === speciesId);
    const byName = [...(species?.breeds ?? [])].sort((a, b) => a.name.localeCompare(b.name, "es"));
    const breeds = byName.sort((a, b) => Number(b.name.startsWith("Mestizo")) - Number(a.name.startsWith("Mestizo")));
    breedBox.setOptions(breeds);
  };
  fillBreeds(currentSpecies ? String(currentSpecies.id) : "");
  if (pet) breedBox.setValue(String(pet.breedId));
  speciesGroup.addEventListener("change", (event) => {
    if (event.target instanceof HTMLInputElement) fillBreeds(event.target.value);
  });

  const getsAlong = (speciesId: number) => pet?.getsAlongWith.find((g) => g.speciesId === speciesId);
  const description = h("textarea", { id: "field-description", name: "description", rows: "6", maxlength: "3000", "aria-describedby": "field-description-hint" });
  description.value = pet?.description ?? "";
  const counter = h("span", { class: "field__counter" }, "");
  const count = (): void => {
    counter.textContent = `${String(description.value.length)} / 3000`;
  };
  description.addEventListener("input", count);
  count();
  const specialNeeds = h("textarea", { id: "field-specialNeeds", name: "specialNeeds", rows: "2", maxlength: "1000" });
  specialNeeds.value = pet?.specialNeeds ?? "";
  const today = new Date();
  const pad = (n: number): string => String(n).padStart(2, "0");
  const todayValue = `${String(today.getFullYear())}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  const group = (legend: string, ...children: Node[]): HTMLElement =>
    h("fieldset", { class: "form__group" }, h("legend", { class: "form__legend" }, legend), ...children);

  const saveButton = submitButton(pet ? "Guardar cambios" : "Dar de alta", "Guardando…");
  saveButton.classList.remove("button--block");
  // Flow 7: "Cambios guardados" next to the button, announced.
  const result = h("span", { class: "form__result", "aria-live": "polite" });

  const form = h(
    "form",
    { class: "form card pet-form" },
    h("p", { class: "form__note" }, "Todos los campos son obligatorios, salvo los marcados como opcionales."),
    group(
      "Quién es",
      field({ name: "name", label: "Nombre", value: pet?.name }),
      // 1/12/2026: species and breed on one line; the breed list opens no wider than its half.
      h("div", { class: "form__row form__row--pair" }, speciesGroup, breed),
      field({
        name: "birthDate",
        label: "Fecha de nacimiento aproximada",
        type: "date",
        value: pet?.birthDate,
        max: { value: todayValue, message: "La fecha de nacimiento no puede ser posterior a hoy." },
      }),
      radioGroup("sex", "Sexo", [["MALE", "Macho"], ["FEMALE", "Hembra"]], pet?.sex),
      radioGroup("size", "Tamaño", [["SMALL", "Pequeño"], ["MEDIUM", "Mediano"], ["LARGE", "Grande"]], pet?.size),
    ),
    group(
      "Su historia",
      h(
        "div",
        { class: "field", "data-field": "description" },
        h("div", { class: "field__label-row" }, h("label", { for: "field-description" }, "Descripción"), counter),
        description,
        h("p", { class: "field__hint", id: "field-description-hint" }, "Cuéntales cómo es en el día a día: qué le gusta, cómo se lleva con la gente, qué necesita…"),
        h("p", { class: "field__error" }),
      ),
      radioGroup("activityLevel", "Nivel de actividad", [["LOW", "Bajo"], ["MEDIUM", "Medio"], ["HIGH", "Alto"]], pet?.activityLevel),
    ),
    group(
      "Convivencia",
      radioGroup("goodWithChildren", "Con niños", [["YES", "Sí"], ["NO", "No"], ["UNKNOWN", "No se sabe"]], pet?.goodWithChildren ?? "UNKNOWN"),
      ...catalogue.species.map((species) => {
        const current = getsAlong(species.id);
        return radioGroup(
          `getsAlong-${String(species.id)}`,
          `Con ${pluralEs(species.name.toLowerCase())}`,
          [["YES", "Sí"], ["NO", "No"], ["UNKNOWN", "No se sabe"]],
          current ? (current.getsAlong ? "YES" : "NO") : "UNKNOWN",
        );
      }),
    ),
    group(
      "Salud",
      // Flow 7: neutral wording, whatever the sex.
      h(
        "div",
        { class: "checkbox-grid" },
        checkbox("vaccinated", "Vacunación al día", pet?.vaccinated ?? false),
        checkbox("dewormed", "Desparasitación", pet?.dewormed ?? false),
        checkbox("sterilized", "Esterilización", pet?.sterilized ?? false),
        checkbox("microchipped", "Microchip", pet?.microchipped ?? false),
      ),
      h(
        "div",
        { class: "field", "data-field": "specialNeeds" },
        h("label", { for: "field-specialNeeds" }, "Necesidades especiales (opcional)"),
        specialNeeds,
        h("p", { class: "field__error" }),
      ),
    ),
    pet ? h("p", { class: "form__note" }, "Las fotos se guardan al momento. Los datos, al pulsar «Guardar cambios».") : null,
    h("div", { class: "form__submit-row" }, saveButton, result),
  );

  onSubmit(form, async () => {
    const radio = (name: string) => textValue(form, name);
    result.textContent = "";
    await save({
      name: textValue(form, "name"),
      breedId: Number(textValue(form, "breedId")) || 0,
      description: textValue(form, "description"),
      birthDate: textValue(form, "birthDate"),
      sex: radio("sex") as PetDataRequest["sex"],
      size: radio("size") as PetDataRequest["size"],
      activityLevel: radio("activityLevel") as PetDataRequest["activityLevel"],
      goodWithChildren: radio("goodWithChildren") as PetDataRequest["goodWithChildren"],
      getsAlongWith: catalogue.species.flatMap((species) => {
        const answer = radio(`getsAlong-${String(species.id)}`);
        return answer === "YES" || answer === "NO" ? [{ speciesId: species.id, getsAlong: answer === "YES" }] : [];
      }),
      vaccinated: checked(form, "vaccinated"),
      dewormed: checked(form, "dewormed"),
      sterilized: checked(form, "sterilized"),
      microchipped: checked(form, "microchipped"),
      specialNeeds: textValue(form, "specialNeeds") || null,
    });
    if (pet) result.replaceChildren(icon("check", 16), "Cambios guardados");
  });
  return form;
}

/** Shown once on the new pet's page, after "Dar de alta" (flow 7). */
let createdFlash = false;

/** RN-49: how long the pet has been waiting for a home. */
function waitingText(createdAt: string): string {
  const days = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000));
  return days === 0 ? "Dada de alta hoy" : days === 1 ? "Lleva 1 día esperando hogar" : `Lleva ${String(days)} días esperando hogar`;
}

/** CU-15 · /protectora/mascotas/nueva and CU-16 · /protectora/mascotas/:id */
export async function renderPetForm(root: HTMLElement, params: RouteParams): Promise<void> {
  const user = await shelterOnly();
  if (!user) return;

  const petId = params["id"] ? Number(params["id"]) : null;
  let title = petId ? "Editar mascota" : "Dar de alta una mascota";
  let body: Node[];
  try {
    const [catalogue, pet, list] = await Promise.all([
      getBreeds(),
      petId ? getMyPet(petId).then((r) => r.pet) : Promise.resolve(null),
      petId ? listMyPets().then((r) => r.pets, () => []) : Promise.resolve([]),
    ]);
    const form = petForm(catalogue, pet, async (data) => {
      if (pet) {
        await updatePet(pet.id, data);
      } else {
        const created = await createPet(data);
        createdFlash = true;
        navigate(`/protectora/mascotas/${String(created.pet.id)}`, { replace: true });
      }
    });
    if (pet) {
      title = pet.name;
      const item = list.find((p) => p.id === pet.id);
      const requests = item?.pendingAdoptions ?? 0;
      const photos = petPhotosSection(pet.id);
      const welcome = createdFlash ? notice("success", "Ya está. Ahora añade sus fotos", "Sin fotos, los adoptantes no la verán con su mejor cara en la galería.") : null;
      createdFlash = false;
      body = [
        // Flow 7: the header says who it is, its status and how long it has been waiting (RN-49).
        h(
          "div",
          { class: "pet-edit-head" },
          item?.photoUrl ? h("img", { class: "pet-edit-head__photo", src: item.photoUrl, alt: "" }) : null,
          h(
            "div",
            {},
            h("p", { class: "pet-edit-head__status" }, statusBadge("pet", pet.status, statusText(pet)), h("span", { class: "muted" }, waitingText(pet.createdAt))),
            h(
              "p",
              { class: "pet-edit-head__links" },
              pet.status === "AVAILABLE" ? h("a", { href: `/mascotas/${String(pet.id)}` }, "Ver cómo la ven los adoptantes") : null,
              h("a", { href: `/protectora/mascotas/${String(pet.id)}/candidatos` }, `Solicitudes de adopción (${String(requests)})`),
            ),
          ),
        ),
        ...(welcome ? [welcome] : []),
        photos,
        form,
        petStatusSection(pet, () => void renderPetForm(root, params)),
      ];
      if (welcome) queueMicrotask(() => photos.querySelector<HTMLElement>("input, button, label")?.focus());
    } else {
      body = [notice("info", "Primero sus datos, después sus fotos", "Al darla de alta podrás añadir sus fotos en la misma ficha."), form];
    }
  } catch (error) {
    body = [notice("error", error instanceof ApiError ? error.message : "No se ha podido cargar la mascota.")];
  }

  document.title = `${title} · Lagun`;
  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("a", { class: "back-link", href: "/protectora/mascotas" }, "← Mis mascotas"),
      h("h1", { class: "display" }, title),
      ...body,
    ]),
  );
}
