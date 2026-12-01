import type { AdoptionEligibilityResponse, PetProfile } from "../../shared/api.js";
import { adoptionNoticeLink } from "../adoption-eligibility.js";
import { removePet } from "../api/admin.js";
import { getAdoptionEligibility, listMyAdoptions } from "../api/adoptions.js";
import { currentUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { listFavorites } from "../api/favorites.js";
import { getPetProfile } from "../api/pets.js";
import { listMyVisits } from "../api/visits.js";
import { ageLabel } from "../age.js";
import { appLayout } from "../components/app-layout.js";
import { authPage } from "../components/auth-layout.js";
import { confirmDialog } from "../components/dialog.js";
import { favoriteButton } from "../components/favorite-button.js";
import { icon } from "../components/icons.js";
import { navFor } from "../components/nav.js";
import { notice } from "../components/notice.js";
import { shelterAvatar } from "../components/shelter-avatar.js";
import { petPlaceholder } from "../components/pet-placeholder.js";
import { myVisitsLink, processBlock } from "../components/process-status.js";
import { visitRequestButton } from "../components/visit-request.js";
import { h, mount } from "../dom.js";
import { petFacts, type Fact, type FactMark } from "../pet-facts.js";
import { processStatus, type ProcessStatus } from "../process-status.js";
import type { RouteParams } from "../router.js";

const SIZE_LABELS: Record<PetProfile["size"], string> = { SMALL: "Pequeño", MEDIUM: "Mediano", LARGE: "Grande" };
const SEX_LABELS: Record<PetProfile["sex"], string> = { MALE: "Macho", FEMALE: "Hembra" };

/** The mark of a fact: drawn ✓ and ✕, a "?" or a "!" in a circle; always next to its text. */
function factMark(mark: FactMark): HTMLElement | null {
  if (mark === null) return null;
  const inner = mark === "yes" ? icon("check", 14) : mark === "no" ? icon("close", 14) : mark === "unknown" ? "?" : "!";
  return h("span", { class: `fact__mark fact__mark--${mark}`, "aria-hidden": "true" }, inner);
}

/** "Equilibrado: paseos diarios…" → the key word in bold, the rest as its explanation. */
function factText(text: string, lead: boolean): Node[] {
  const cut = text.indexOf(": ");
  if (!lead || cut < 0) return [h("span", {}, text)];
  return [h("span", {}, h("strong", { class: "fact__key" }, text.slice(0, cut)), ` · ${text.slice(cut + 2)}`)];
}

/** One row of "Lo que debes saber": its label at the left, its facts flowing at the right. */
function factRow(title: string, list: Fact[], options: { lead?: boolean } = {}): HTMLElement {
  return h(
    "section",
    { class: "know__row" },
    h("h3", { class: "know__label" }, title),
    h(
      "ul",
      { class: `know__facts${options.lead ? " know__facts--lead" : ""}` },
      ...list.map((fact) => h("li", { class: "fact" }, factMark(fact.mark), ...factText(fact.text, options.lead === true))),
    ),
  );
}

/**
 * T-47 (option B, 30/11/2026): what weighs in the decision. 1/12/2026 (impeccable layout): the
 * special needs, when there are any, lead as a warning note; below, three rows (character, living
 * together, health) with the label at the left and the short facts flowing in line, so the eye
 * scans one row at a time instead of three narrow, uneven columns.
 */
function whatToKnow(pet: PetProfile): HTMLElement {
  const facts = petFacts(pet);
  const needs = facts.health.find((fact) => fact.mark === "note");
  const health = facts.health.filter((fact) => fact !== needs);
  let needsNote: HTMLElement | null = null;
  if (needs) {
    const cut = needs.text.indexOf(": ");
    const detail = cut < 0 ? needs.text : needs.text.slice(cut + 2);
    needsNote = notice("warning", "Necesidades especiales", `${detail.charAt(0).toUpperCase()}${detail.slice(1)}`);
    // Part of the page, not news: no live region.
    needsNote.removeAttribute("role");
    needsNote.classList.add("know__needs");
  }
  return h(
    "section",
    { class: "know", "aria-labelledby": "know-title" },
    h("h2", { class: "profile__section-title", id: "know-title" }, "Lo que debes saber"),
    needsNote,
    h(
      "div",
      { class: "know__rows" },
      factRow("Carácter", facts.character, { lead: true }),
      factRow("Convivencia", facts.living),
      factRow("Salud", health),
    ),
  );
}

/**
 * The main photo and its thumbnails; tapping a thumbnail shows it big (RN-51: the first is the main one).
 * T-47: `overlays` sit on the photo (the status at the top left, the heart at the top right).
 */
function photoGallery(pet: PetProfile, overlays: (Node | null)[]): HTMLElement {
  const [first] = pet.photos;
  if (!first) return h("div", { class: "profile-stage" }, petPlaceholder("profile-photo profile-photo--empty", { label: "Sin foto" }), ...overlays);

  // Flow 3: the alternative text says which photo it is.
  const altFor = (index: number): string =>
    pet.photos.length > 1 ? `Foto ${String(index + 1)} de ${String(pet.photos.length)} de ${pet.name}` : `Foto de ${pet.name}`;
  const main = h("img", { class: "profile-photo", src: first.url, alt: altFor(0) });
  const thumbs = pet.photos.map((photo, index) => {
    const thumb = h(
      "button",
      { type: "button", class: "profile-thumb", "aria-label": `Ver la foto ${String(index + 1)}`, "aria-pressed": index === 0 ? "true" : "false" },
      h("img", { src: photo.url, alt: "", loading: "lazy" }),
    );
    thumb.addEventListener("click", () => {
      main.src = photo.url;
      main.alt = altFor(index);
      thumbs.forEach((other) => other.setAttribute("aria-pressed", other === thumb ? "true" : "false"));
    });
    return thumb;
  });
  return h("div", {}, h("div", { class: "profile-stage" }, main, ...overlays), pet.photos.length > 1 ? h("div", { class: "profile-thumbs" }, ...thumbs) : null);
}

type Eligibility = AdoptionEligibilityResponse["eligibility"];

/**
 * CU-27, T-52: "Solicitar adopción" is a link only when the adopter can request it; otherwise a
 * disabled button with the reason below. Without an answer (`null`), the server checks on submit.
 */
function adoptionAction(pet: PetProfile, eligibility: Eligibility | null): HTMLElement {
  // Flow 3: when the check itself failed, the button is not offered as if nothing happened.
  if (!eligibility) {
    return h(
      "div",
      { class: "adoption-action" },
      h("button", { type: "button", class: "button button--secondary", disabled: true, "aria-describedby": "adoption-reason" }, icon("document", 18), "Solicitar adopción"),
      h("p", { class: "field__hint", id: "adoption-reason" }, "No hemos podido comprobar si ya puedes solicitar su adopción. Recarga la página en un momento."),
    );
  }
  if (eligibility.canRequest) {
    return h("a", { class: "button button--secondary", href: `/mascotas/${String(pet.id)}/adoptar` }, icon("document", 18), "Solicitar adopción");
  }
  const link = eligibility.reason ? adoptionNoticeLink(eligibility.reason) : null;
  return h(
    "div",
    { class: "adoption-action" },
    h("button", { type: "button", class: "button button--secondary", disabled: true, "aria-describedby": "adoption-reason" }, icon("document", 18), "Solicitar adopción"),
    h(
      "p",
      { class: "field__hint", id: "adoption-reason" },
      eligibility.message ?? "",
      link ? " " : null,
      link ? h("a", { href: link.href }, link.label) : null,
    ),
  );
}

/** T-47: the element for the block's action; "Solicitar adopción" is the screen's one primary button (RN-116). */
function processAction(pet: PetProfile, status: ProcessStatus): HTMLElement | null {
  switch (status.action) {
    case "REQUEST_VISIT":
      return visitRequestButton(pet);
    case "REQUEST_ADOPTION":
      return h("a", { class: "button button--primary", href: `/mascotas/${String(pet.id)}/adoptar` }, icon("document", 18), "Solicitar adopción");
    case "CHAT":
      return h("a", { class: "button button--secondary", href: "/mensajes" }, "Ir al chat");
    case "MY_VISITS":
      return myVisitsLink();
    default:
      return null;
  }
}

/** CU-41, RN-163: "Retirar ficha", after a confirmation; the shelter cannot reactivate it (RN-64). */
function removeButton(pet: PetProfile, message: HTMLElement): HTMLElement {
  const button = h("button", { type: "button", class: "button button--danger" }, "Retirar ficha");
  button.addEventListener("click", () => {
    void confirmDialog({
      title: `¿Retirar la ficha de ${pet.name}?`,
      body: "Se retira por contenido inapropiado: dejará de verse y la protectora no podrá reactivarla.",
      confirmLabel: "Retirar ficha",
      cancelLabel: "Volver",
      tone: "danger",
    }).then((ok) => {
      if (!ok) return;
      button.disabled = true;
      removePet(pet.id).then(
        () => {
          message.replaceChildren(notice("success", `Has retirado la ficha de ${pet.name}.`));
        },
        (error: unknown) => {
          button.disabled = false;
          message.replaceChildren(notice("error", error instanceof ApiError ? error.message : "No se ha podido retirar la ficha."));
        },
      );
    });
  });
  return button;
}

/** `favorite`: null when the user is not an adopter (only adopters keep favourites, CU-12). */
/** `process`: null when it could not be worked out; the profile then falls back to the plain buttons. */
function profileContent(pet: PetProfile, favorite: boolean | null, eligibility: Eligibility | null, process: ProcessStatus | null, isAdmin = false): Node[] {
  const message = h("div", {});
  // T-47: on the photo, the status at the top left and (adopters only, RN-73) the gallery's heart at the top right.
  const overlays = [
    h("span", { class: "badge badge--sky profile-stage__status" }, "Disponible"),
    favorite === null ? null : favoriteButton(pet.id, favorite, (text) => message.replaceChildren(notice("error", text))),
  ];

  return [
    h("a", { class: "back-link", href: "/mascotas" }, "← Volver a explorar"),
    h(
      "div",
      { class: "profile" },
      h(
        "div",
        { class: "profile__main" },
        photoGallery(pet, overlays),
        h("h2", { class: "profile__section-title" }, `Sobre ${pet.name}`),
        h("p", { class: "profile__description" }, pet.description),
        whatToKnow(pet),
      ),
      h(
        "aside",
        { class: "card profile__side" },
        // Flow 3: the shelter is a link to its page, with its "Validada" (only validated shelters show pets, RN-22).
        // T-47 (30/11/2026): larger, with its logo and where it is, so it reads before the pet's details.
        h(
          "div",
          { class: "profile__shelter" },
          h(
            "a",
            { class: "profile__shelter-link", href: `/protectoras/${String(pet.shelter.id)}` },
            shelterAvatar(pet.shelter.name, pet.shelter.logoUrl, "medium"),
            h("span", { class: "profile__shelter-text" }, h("span", { class: "profile__shelter-name" }, pet.shelter.name), h("span", { class: "muted" }, `${pet.shelter.locality} (${pet.shelter.provinceName})`)),
          ),
          h("span", { class: "badge badge--sky badge--icon" }, icon("shield", 14), "Validada"),
        ),
        h("h1", { class: "display" }, pet.name),
        h("p", { class: "muted" }, `${pet.breedName} · ${ageLabel(pet.birthDate)} · ${SEX_LABELS[pet.sex]} · ${SIZE_LABELS[pet.size]}`),
        // T-47: where the adopter is with this pet, and the one next step (only adopters, CU-23).
        favorite !== null && process ? processBlock(process, processAction(pet, process)) : null,
        // Without the process (the lists failed): CU-23 and CU-27, T-52 as before; the server checks on submit.
        favorite !== null && !process ? visitRequestButton(pet) : null,
        favorite !== null && !process ? adoptionAction(pet, eligibility) : null,
        // Flow 3 (mockup 04): before the first request there is no chat yet.
        favorite !== null && (!process || process.action === "REQUEST_VISIT")
          ? h("p", { class: "profile__note" }, icon("chat", 16), "El chat con la protectora se abre cuando pides tu primera visita a esta protectora.")
          : null,
        // RN-206: only text, there is no fee field (decision of 28/11/2026).
        favorite !== null
          ? h("p", { class: "profile__note" }, icon("document", 16), "Los detalles de la adopción los acordaréis tú y la protectora, cuando llegue el momento.")
          : null,
        // CU-41: the administrator removes a pet with inappropriate content.
        isAdmin ? removeButton(pet, message) : null,
        message,
      ),
    ),
  ];
}

/** CU-11 · /mascotas/:id: only with a session (RN-188). */
export async function renderPetProfile(root: HTMLElement, params: RouteParams): Promise<void> {
  const user = await currentUser();
  if (!user) {
    // RN-188, CU-11: no public profiles; the visitor is invited to sign up or log in.
    mount(
      root,
      authPage({
        title: "Regístrate para ver esta ficha",
        documentTitle: "Ficha de la mascota",
        subtitle: "Para conocer a cada mascota necesitas una cuenta. Crearla es gratis.",
        back: { href: "/mascotas", label: "Volver a la galería" },
        content: [
          h(
            "div",
            { class: "dialog__actions" },
            h("a", { class: "button button--secondary", href: "/iniciar-sesion" }, "Iniciar sesión"),
            h("a", { class: "button button--primary", href: "/registro/adoptante" }, "Crear cuenta de adoptante"),
          ),
        ],
      }),
    );
    return;
  }

  let content: Node[];
  try {
    const id = Number(params["id"]);
    const adopter = user.role === "ADOPTER";
    const [{ pet }, favorites, eligibility, lists] = await Promise.all([
      getPetProfile(id),
      adopter ? listFavorites().then((r) => r.favorites.some((f) => f.id === id)) : Promise.resolve(null),
      // T-52: if the check fails, the button stays enabled and the server answers on submit.
      adopter ? getAdoptionEligibility(id).then((r) => r.eligibility, () => null) : Promise.resolve(null),
      // T-47: the adopter's visits and adoptions, for the process block (null if they fail).
      adopter
        ? Promise.all([listMyVisits(), listMyAdoptions()]).then(
            ([v, a]) => ({ visits: v.visits, adoptions: a.adoptions }),
            () => null,
          )
        : Promise.resolve(null),
    ]);
    // RN-118: with a no-show at this shelter (or blocked), the server's reason replaces the next step.
    const restriction = eligibility?.reason === "BLOCKED" || eligibility?.reason === "NO_SHOW" ? eligibility.message : null;
    // CU-11: only available pets have a visible profile.
    const process = lists ? processStatus({ pet: { id: pet.id, name: pet.name, sex: pet.sex, status: "AVAILABLE" }, ...lists, restriction }) : null;
    document.title = `${pet.name} · Lagun`;
    content = profileContent(pet, favorites, eligibility, process, user.role === "ADMIN");
  } catch (error) {
    content = [
      h("a", { class: "back-link", href: "/mascotas" }, "← Volver a explorar"),
      notice("error", error instanceof ApiError ? error.message : "No se ha podido cargar la ficha."),
    ];
  }
  mount(root, appLayout(user, navFor(user.role), content));
}
