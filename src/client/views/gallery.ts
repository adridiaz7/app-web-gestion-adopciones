import type { BreedsResponse, GalleryPet, ProvincesResponse, ShelterCard } from "../../shared/api.js";
import { currentUser, getProvinces, type SessionUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { listFavorites } from "../api/favorites.js";
import { getBreeds, getGallery } from "../api/pets.js";
import { AGE_CHOICES, ageLabel } from "../age.js";
import { appLayout } from "../components/app-layout.js";
import { brand } from "../components/auth-layout.js";
import { favoriteButton } from "../components/favorite-button.js";
import { icon, type IconName } from "../components/icons.js";
import { navFor } from "../components/nav.js";
import { emptyState } from "../components/empty-state.js";
import { notice } from "../components/notice.js";
import { provinceCombobox } from "../components/province-combobox.js";
import { searchSegment } from "../components/search-bar.js";
import { shelterAvatar, shelterName } from "../components/shelter-avatar.js";
import { petPlaceholder } from "../components/pet-placeholder.js";
import { modeSwitch } from "../components/mode-switch.js";
import { h, mount } from "../dom.js";
import { galleryQueryString, type GalleryFilterValues } from "../gallery-query.js";

const SIZE_LABELS: Record<GalleryPet["size"], string> = { SMALL: "Pequeño", MEDIUM: "Mediano", LARGE: "Grande" };
const SEX_LABELS: Record<GalleryPet["sex"], string> = { MALE: "Macho", FEMALE: "Hembra" };

type Option = [value: string, label: string];

/** A compact select for the filter bar; the first option ("") means "any". */
function filterSelect(name: keyof GalleryFilterValues, label: string, anyLabel: string, options: Option[]): HTMLSelectElement {
  return h(
    "select",
    { name, class: "search-bar__select", "aria-label": label },
    h("option", { value: "" }, anyLabel),
    ...options.map(([value, text]) => h("option", { value }, text)),
  );
}

/** RN-187: a visitor who taps a card is invited to sign up, with that pet in view. */
interface SignUpDialog {
  dialog: HTMLDialogElement;
  open: (pet: GalleryPet) => void;
  /** T-63: the same invitation for a shelter card, with its logo as the picture. */
  openWith: (name: string, picture: Node) => void;
}

function signUpDialog(): SignUpDialog {
  const media = h("div", { class: "signup-dialog__media" });
  const title = h("h2", { class: "modal__title", id: "signup-dialog-title" }, "");
  const later = h("button", { type: "button", class: "signup-dialog__later" }, "Ahora no");
  const dialog = h(
    "dialog",
    { class: "modal signup-dialog", "aria-labelledby": "signup-dialog-title" },
    media,
    title,
    h(
      "p",
      { class: "signup-dialog__text" },
      "Con una cuenta de adoptante ves su ficha completa, guardas tus favoritas y pides una visita a la protectora.",
    ),
    h(
      "div",
      { class: "signup-dialog__actions" },
      h("a", { class: "button button--primary", href: "/registro/adoptante" }, "Crear cuenta de adoptante"),
      h("a", { class: "link", href: "/iniciar-sesion" }, "Ya tengo cuenta"),
    ),
    later,
  );
  later.addEventListener("click", () => dialog.close());
  // A click on the veil, outside the box, closes it as well.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  const openWith = (name: string, picture: Node): void => {
    media.replaceChildren(picture);
    title.textContent = `Para conocer a ${name}, crea tu cuenta`;
    dialog.showModal();
  };
  const open = (pet: GalleryPet): void =>
    openWith(
      pet.name,
      pet.photoUrl
        ? h("img", { class: "signup-dialog__photo", src: pet.photoUrl, alt: "" })
        : petPlaceholder("signup-dialog__photo pet-card__photo--empty"),
    );
  return { dialog, open, openWith };
}

/** With a session the card opens the profile (CU-11); without one, `onOpen` invites to sign up (RN-187). */
export function petCard(pet: GalleryPet, onOpen: ((pet: GalleryPet) => void) | null, showPlace = true): HTMLElement {
  const photo = pet.photoUrl
    ? h("img", { class: "pet-card__photo", src: pet.photoUrl, alt: `Foto de ${pet.name}`, loading: "lazy" })
    : petPlaceholder("pet-card__photo pet-card__photo--empty");
  const body = h(
    "div",
    { class: "pet-card__body" },
    h("h2", { class: "pet-card__name" }, pet.name),
    h("p", { class: "muted" }, pet.breedName),
    h("p", { class: "pet-card__traits" }, `${ageLabel(pet.birthDate)} · ${SEX_LABELS[pet.sex]} · ${SIZE_LABELS[pet.size]}`),
    // Inside a shelter's own page the place would only repeat the page (flow 2).
    showPlace ? h("p", { class: "pet-card__place" }, shelterName(pet.shelterName, pet.shelterLogoUrl), h("span", {}, ` · ${pet.provinceName}`)) : null,
  );
  // The card is always a link whose text is its content; a visitor gets the invitation instead of the profile.
  const card = h("a", { class: "card pet-card pet-card--button", href: `/mascotas/${String(pet.id)}` }, photo, body);
  if (onOpen) {
    card.addEventListener("click", (event) => {
      event.preventDefault();
      onOpen(pet);
    });
  }
  return card;
}

/** Flow 1: a visitor picks the species with chips ("Todas" first). */
function speciesChips(catalogue: BreedsResponse): HTMLElement {
  const chip = (value: string, label: string, checked: boolean): HTMLElement =>
    h("label", { class: "chip" }, h("input", { type: "radio", class: "chip__input", name: "speciesId", value, checked }), h("span", {}, label));
  return h(
    "div",
    { class: "chips filter-chips", role: "radiogroup", "aria-label": "Especie" },
    chip("", "Todas", true),
    ...catalogue.species.map((s) => chip(String(s.id), s.name, false)),
  );
}

interface GalleryParts {
  filters: HTMLElement;
  count: HTMLElement;
  results: Node[];
}

/** The filter bar and the results, which reload on every change. `signUp` is the visitor's invitation (RN-187). */
function galleryContent(
  catalogue: BreedsResponse,
  provinces: ProvincesResponse,
  user: SessionUser | null,
  signUp: SignUpDialog | null,
): GalleryParts {
  // 30/11 · One rounded bar, as in docs/ux-ui/landing.png: Especie, Provincia and Tamaño in sight, the rest
  // under "Más filtros". The same bar for visitors and users with a session.
  const breed = filterSelect("breedId", "Raza", "Todas", []);
  const province = provinceCombobox("provinceId", provinces.provinces);
  const size = filterSelect("size", "Tamaño", "Cualquiera", Object.entries(SIZE_LABELS));
  const others = [
    breed,
    filterSelect("sex", "Sexo", "Cualquiera", Object.entries(SEX_LABELS)),
    filterSelect("minAgeMonths", "Edad mínima", "Sin límite", AGE_CHOICES),
    filterSelect("maxAgeMonths", "Edad máxima", "Sin límite", AGE_CHOICES),
  ];
  const species = speciesChips(catalogue);
  const more = h(
    "details",
    { class: "search-bar__more" },
    h("summary", { class: "search-bar__more-toggle" }, icon("settings", 18), "Más filtros"),
    h(
      "div",
      { class: "search-bar__panel" },
      ...others.map((select) => searchSegment(select.getAttribute("aria-label") ?? "", select)),
    ),
  );
  const form = h(
    "form",
    { class: "search-bar", "aria-label": "Filtros" },
    searchSegment("Especie", species),
    searchSegment("Provincia", province.root, province.input),
    searchSegment("Tamaño", size),
    more,
  );

  const chosenSpecies = (): string => String(new FormData(form).get("speciesId") ?? "");
  const fillBreeds = (): void => {
    const value = chosenSpecies();
    const chosen = catalogue.species.filter((s) => value === "" || String(s.id) === value);
    breed.replaceChildren(
      h("option", { value: "" }, "Todas"),
      ...chosen.flatMap((s) => s.breeds.map((b) => h("option", { value: String(b.id) }, b.name))),
    );
  };
  // Flow 2: the filters live in the address, so they are still there after visiting a profile.
  const initial = new URLSearchParams(location.search);
  const restore = (): void => {
    for (const control of form.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[name]")) {
      const value = initial.get(control.name) ?? "";
      if (control instanceof HTMLInputElement && control.type === "radio") control.checked = control.value === value;
      else if (control.name !== "breedId") control.value = value;
    }
    province.setValue(initial.get("provinceId") ?? "");
    fillBreeds();
    breed.value = initial.get("breedId") ?? "";
  };
  restore();
  // With one of the hidden filters in use, "Más filtros" starts open.
  if (others.some((select) => select.value !== "")) more.setAttribute("open", "");
  // The panel floats over the cards, so a click outside or Esc closes it (the listeners leave with the page).
  const closeMore = (event: Event): void => {
    if (!more.isConnected) {
      document.removeEventListener("click", closeMore);
      document.removeEventListener("keydown", closeMore);
      return;
    }
    if (!more.open) return;
    if (event instanceof KeyboardEvent ? event.key === "Escape" : !more.contains(event.target as Node)) {
      more.open = false;
      if (event instanceof KeyboardEvent) more.querySelector("summary")?.focus();
    }
  };
  document.addEventListener("click", closeMore);
  document.addEventListener("keydown", closeMore);

  const count = h("p", { class: "gallery-count", "aria-live": "polite" }, "");
  const clear = h("button", { type: "button", class: "filter-clear", hidden: true }, "Quitar filtros");
  const filters = h("div", { class: "search-bar-row" }, form, clear);
  const grid = h("div", { class: "pet-grid" });
  // RN-187: visitors get the invitation; users with a session open the profile.
  const onOpen = signUp ? signUp.open : null;

  // RN-73: adopters get a heart on each card; their current favourites are marked.
  const message = h("div", {});
  const favoriteIds =
    user?.role === "ADOPTER" ? listFavorites().then(({ favorites }) => new Set(favorites.map((f) => f.id)), () => new Set<number>()) : null;
  const cardFor = (pet: GalleryPet, favorites: Set<number> | null): HTMLElement => {
    const card = petCard(pet, onOpen);
    if (!favorites) return card;
    const heart = favoriteButton(pet.id, favorites.has(pet.id), (text) => message.replaceChildren(notice("error", text)));
    return h("div", { class: "pet-card-wrap" }, card, heart);
  };

  let request = 0;
  const load = async (): Promise<void> => {
    const mine = ++request;
    const values = Object.fromEntries(new FormData(form)) as GalleryFilterValues;
    const query = galleryQueryString(values);
    clear.hidden = query === "";
    // Only the gallery's own address is rewritten, never the one of a screen opened meanwhile.
    if (location.pathname === "/mascotas") history.replaceState(history.state, "", `/mascotas${query}`);
    // Flow 2: an impossible age range is said, not sent.
    const min = Number(values.minAgeMonths || 0);
    const max = Number(values.maxAgeMonths || 0);
    if (values.minAgeMonths && values.maxAgeMonths && min > max) {
      count.textContent = "";
      message.replaceChildren(notice("warning", "La edad mínima es mayor que la máxima", "Cambia una de las dos para ver mascotas."));
      grid.replaceChildren();
      return;
    }
    message.replaceChildren();
    try {
      const [{ pets }, favorites] = await Promise.all([getGallery(query), favoriteIds]);
      if (mine !== request) return;
      count.textContent = pets.length === 1 ? "1 mascota" : `${String(pets.length)} mascotas`;
      grid.replaceChildren(
        ...(pets.length === 0
          ? [
              emptyState({
                illustration: "search",
                title: "No hay mascotas disponibles con estos filtros",
                text: "Prueba a quitar alguno: hay muchas mascotas esperando a que las conozcas.",
                action: { label: "Quitar filtros", href: "/mascotas" },
              }),
            ]
          : pets.map((pet) => cardFor(pet, favorites))),
      );
    } catch (error) {
      if (mine !== request) return;
      count.textContent = "";
      grid.replaceChildren(notice("error", error instanceof ApiError ? error.message : "No se han podido cargar las mascotas."));
    }
  };

  form.addEventListener("change", (event) => {
    if (event.target instanceof HTMLElement && event.target.getAttribute("name") === "speciesId") fillBreeds();
    void load();
  });
  form.addEventListener("submit", (event) => event.preventDefault());
  clear.addEventListener("click", () => {
    for (const control of form.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[name]")) {
      if (control instanceof HTMLInputElement && control.type === "radio") control.checked = control.value === "";
      else control.value = "";
    }
    province.setValue("");
    fillBreeds();
    void load();
  });
  void load();

  return { filters, count, results: [message, grid] };
}

/** Flow 1: the three steps of adopting through Lagun, each with its own icon. */
const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: "search", title: "Encuentra", text: "Mira las mascotas de las protectoras y filtra por lo que buscas." },
  { icon: "chat", title: "Visítala y habla con la protectora", text: "Pide una visita y resuelve tus dudas por el chat." },
  { icon: "document", title: "Solicita la adopción", text: "Después de la visita, envía tu solicitud desde su ficha." },
];

/** Flow 1: what Lagun is, for a visitor who arrives without a session. Photos come from the real gallery. */
function publicHero(photos: string[]): HTMLElement {
  return h(
    "section",
    { class: "public-hero", "aria-labelledby": "public-hero-title" },
    h(
      "div",
      { class: "public-hero__text" },
      h("h1", { class: "public-hero__title", id: "public-hero-title" }, "Busca, visita y adopta, todo en un mismo sitio"),
      h(
        "p",
        { class: "public-hero__lead" },
        "Conoce a las mascotas de las protectoras, pide una visita y habla con ellas antes de dar el paso.",
      ),
      h(
        "ol",
        { class: "public-steps" },
        ...STEPS.map((step) =>
          h(
            "li",
            { class: "public-steps__item" },
            h("span", { class: "public-steps__icon" }, icon(step.icon, 22)),
            h("span", { class: "public-steps__title" }, step.title),
            h("span", { class: "public-steps__text" }, step.text),
          ),
        ),
      ),
    ),
    photos.length >= 3
      ? h(
          "div",
          { class: "public-hero__photos", "aria-hidden": "true" },
          ...photos.slice(0, 3).map((src, index) => h("img", { class: `public-hero__photo public-hero__photo--${String(index + 1)}`, src, alt: "" })),
        )
      : null,
  );
}

/** Flow 1: the closing invitation, under the gallery. */
function publicInvitation(): HTMLElement {
  return h(
    "aside",
    { class: "public-cta", "aria-labelledby": "public-cta-title" },
    h("span", { class: "public-cta__icon" }, icon("heart", 24)),
    h(
      "div",
      { class: "public-cta__text" },
      h("h2", { class: "public-cta__title", id: "public-cta-title" }, "Crea una cuenta para conocerlas a todas"),
      h("p", {}, "Con tu cuenta ves cada ficha, guardas tus favoritas y pides visitas."),
    ),
    h(
      "div",
      { class: "public-cta__actions" },
      // One orange per screen: the header already carries "Crear cuenta" in apricot.
      h("a", { class: "button button--secondary", href: "/registro" }, "Crear cuenta"),
      h("a", { class: "link", href: "/iniciar-sesion" }, "Ya tengo cuenta"),
    ),
  );
}

/** CU-09 · /mascotas: the gallery, open to visitors (RN-187) and to logged-in users. */
export async function renderGallery(root: HTMLElement): Promise<void> {
  const user = await currentUser();

  // The invitation lives outside the gallery: it works in both tabs, even if the gallery fails to load.
  const signUp = user ? null : signUpDialog();
  let parts: GalleryParts | null = null;
  let failure: Node | null = null;
  try {
    const [catalogue, provinces] = await Promise.all([getBreeds(), getProvinces()]);
    parts = galleryContent(catalogue, provinces, user, signUp);
  } catch (error) {
    failure = notice("error", error instanceof ApiError ? error.message : "No se ha podido cargar la galería.");
  }

  if (user) {
    document.title = "Mascotas en adopción · Lagun";
    // Flow 2: the count sits with the title, and the subtitle speaks to the adopter.
    const heading = [
      h("div", { class: "page-head" }, h("h1", { class: "display" }, "Mascotas en adopción"), parts ? parts.count : null),
      h("p", { class: "page-lead" }, "Todas esperan en una protectora. Filtra para encontrar la que encaja con tu casa y tu vida."),
    ];
    const content = parts ? [parts.filters, ...parts.results] : [failure as Node];
    // CU-10 is the adopter's: only they switch between discover mode and this gallery.
    const toggle = user.role === "ADOPTER" ? [modeSwitch("search")] : [];
    mount(root, appLayout(user, navFor(user.role), [...heading, exploreTabs("pets"), ...content, ...toggle]));
    return;
  }

  document.title = "Lagun · Adopta una mascota de una protectora";
  // The hero shows three real pets; without photos it simply goes without them.
  const photos = await getGallery("").then(
    ({ pets }) => pets.flatMap((pet) => (pet.photoUrl ? [pet.photoUrl] : [])),
    () => [],
  );

  mount(
    root,
    h(
      "div",
      { class: "public-page" },
      h(
        "header",
        { class: "public-page__header" },
        brand(),
        h(
          "nav",
          { class: "public-page__actions", "aria-label": "Cuenta" },
          h("a", { class: "public-page__shelter-link", href: "/registro/protectora" }, "¿Eres una protectora?"),
          h("a", { class: "button button--secondary button--small", href: "/iniciar-sesion" }, "Iniciar sesión"),
          h("a", { class: "button button--primary button--small", href: "/registro" }, "Crear cuenta"),
        ),
      ),
      h(
        "main",
        { class: "public-page__main" },
        publicHero(photos),
        publicExplore(parts, failure, signUp ?? signUpDialog()),
        publicInvitation(),
      ),
    ),
  );
}

/**
 * T-63 · The visitor explores pets or shelters (RN-187), in two tabs. The shelters load the first time
 * their tab opens; a card of either kind invites to sign up.
 */
function publicExplore(parts: GalleryParts | null, failure: Node | null, signUp: SignUpDialog): HTMLElement {
  const title = h("h2", { class: "public-gallery__title", id: "public-gallery-title" }, "Mascotas en adopción");
  const petsPanel = h(
    "div",
    { class: "public-gallery__panel", id: "public-panel-pets", role: "tabpanel", "aria-labelledby": "public-tab-pets" },
    ...(parts ? [parts.filters, ...parts.results] : [failure as Node]),
  );
  const sheltersPanel = h("div", {
    class: "public-gallery__panel",
    id: "public-panel-shelters",
    role: "tabpanel",
    "aria-labelledby": "public-tab-shelters",
    hidden: true,
  });
  const tab = (key: "pets" | "shelters", label: string): HTMLButtonElement =>
    h(
      "button",
      { type: "button", class: "tabs__tab", role: "tab", id: `public-tab-${key}`, "aria-controls": `public-panel-${key}` },
      label,
    );
  const tabs = { pets: tab("pets", "Mascotas"), shelters: tab("shelters", "Protectoras") };
  let sheltersLoaded = false;

  const loadShelters = async (): Promise<void> => {
    sheltersLoaded = true;
    try {
      const [{ shelterSearchContent }, provinces] = await Promise.all([import("./shelters.js"), getProvinces()]);
      const invite = (shelter: ShelterCard): void => signUp.openWith(shelter.name, shelterAvatar(shelter.name, shelter.logoUrl, "large"));
      sheltersPanel.replaceChildren(...shelterSearchContent(provinces, invite));
    } catch (error) {
      sheltersPanel.replaceChildren(notice("error", error instanceof ApiError ? error.message : "No se han podido cargar las protectoras."));
    }
  };

  const select = (key: "pets" | "shelters", focus = false): void => {
    for (const [name, button] of Object.entries(tabs)) {
      const on = name === key;
      button.setAttribute("aria-selected", String(on));
      button.tabIndex = on ? 0 : -1;
      if (on && focus) button.focus();
    }
    petsPanel.hidden = key !== "pets";
    sheltersPanel.hidden = key !== "shelters";
    title.textContent = key === "pets" ? "Mascotas en adopción" : "Protectoras";
    if (parts) parts.count.hidden = key !== "pets";
    if (key === "shelters" && !sheltersLoaded) void loadShelters();
  };
  for (const [key, button] of Object.entries(tabs) as ["pets" | "shelters", HTMLButtonElement][]) {
    button.addEventListener("click", () => select(key));
    // Arrows move between the two tabs, as in any tab list.
    button.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        select(key === "pets" ? "shelters" : "pets", true);
      }
    });
  }
  select("pets");

  return h(
    "section",
    { class: "public-gallery", "aria-labelledby": "public-gallery-title" },
    h("div", { class: "public-gallery__head" }, title, parts ? parts.count : null),
    h("div", { class: "tabs public-gallery__tabs", role: "tablist", "aria-label": "Qué quieres ver" }, tabs.pets, tabs.shelters),
    petsPanel,
    sheltersPanel,
    // Outside both panels: inside a hidden panel the modal would open invisible.
    signUp.dialog,
  );
}

/**
 * Tabs of "Explorar" for users with a session (CU-09, CU-13). T-47 (mockup app-adoptante/01):
 * discover mode (CU-10) is not a tab but a way of seeing the pets, chosen with modeSwitch, so
 * "Mascotas" stays marked in both modes.
 */
export function exploreTabs(current: "discover" | "pets" | "shelters"): HTMLElement {
  const tab = (href: string, label: string, active: boolean) =>
    h("a", { class: "tabs__tab", href, "aria-current": active ? "page" : undefined }, label);
  return h(
    "nav",
    { class: "tabs", "aria-label": "Explorar" },
    tab("/mascotas", "Mascotas", current === "pets" || current === "discover"),
    tab("/protectoras", "Protectoras", current === "shelters"),
  );
}
