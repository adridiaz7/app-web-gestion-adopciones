import type { ProvincesResponse, ShelterCard, ShelterPageResponse } from "../../shared/api.js";
import { currentUser, getProvinces, type SessionUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { listFavorites } from "../api/favorites.js";
import { getShelterPage, searchShelters } from "../api/shelters.js";
import { blockNoticeText } from "../block-notice.js";
import { appLayout } from "../components/app-layout.js";
import { favoriteButton } from "../components/favorite-button.js";
import { icon } from "../components/icons.js";
import { navFor } from "../components/nav.js";
import { notice } from "../components/notice.js";
import { provinceCombobox } from "../components/province-combobox.js";
import { searchSegment } from "../components/search-bar.js";
import { shelterAvatar } from "../components/shelter-avatar.js";
import { h, mount } from "../dom.js";
import { navigate, type RouteParams } from "../router.js";
import { exploreTabs, petCard } from "./gallery.js";

/** RN-187: searching shelters needs a session. Returns the user, or null after redirecting. */
async function loggedIn(): Promise<SessionUser | null> {
  const user = await currentUser();
  if (!user) navigate("/iniciar-sesion", { replace: true });
  return user;
}

/** Flow 2: logos and initials share one oat frame of a fixed size. */
const avatar = (name: string, logoUrl: string | null, size: "" | "--large" = ""): HTMLElement =>
  shelterAvatar(name, logoUrl, size === "--large" ? "large" : "medium");

/** Flow 2: "Validada" carries a shield and says what it means. */
function validatedBadge(): HTMLElement {
  return h(
    "span",
    { class: "badge badge--sky badge--icon", title: "El equipo de Lagun ha comprobado el CIF y los datos de esta protectora." },
    icon("shield", 14),
    "Validada",
    h("span", { class: "visually-hidden" }, ": el equipo de Lagun ha comprobado el CIF y los datos de esta protectora"),
  );
}

/** With a session the card opens the shelter's page; without one, `onOpen` invites to sign up (RN-187, T-63). */
function shelterCard(shelter: ShelterCard, onOpen: ((shelter: ShelterCard) => void) | null = null): HTMLElement {
  const card = h(
    "a",
    { class: "card shelter-card", href: `/protectoras/${String(shelter.id)}` },
    avatar(shelter.name, shelter.logoUrl),
    h(
      "div",
      { class: "shelter-card__body" },
      h("h2", { class: "pet-card__name" }, shelter.name),
      h("p", { class: "muted" }, `${shelter.locality} (${shelter.provinceName})`),
      shelter.description ? h("p", { class: "shelter-card__description" }, shelter.description) : null,
      // Flow 2: the most useful figure, as a badge.
      h(
        "span",
        { class: "badge badge--icon shelter-card__count" },
        icon("paw", 14),
        shelter.availablePets === 1 ? "1 mascota disponible" : `${String(shelter.availablePets)} mascotas disponibles`,
      ),
    ),
  );
  if (onOpen) {
    card.addEventListener("click", (event) => {
      event.preventDefault();
      onOpen(shelter);
    });
  }
  return card;
}

/** CU-13: the search bar and the shelter cards. Visitors pass `onOpen` (RN-187, T-63). */
export function shelterSearchContent(provinces: ProvincesResponse, onOpen: ((shelter: ShelterCard) => void) | null = null): Node[] {
  // 30/11 · The same rounded bar as the gallery, with the province box that filters while typing.
  const name = h("input", { type: "search", name: "name", class: "search-bar__text", placeholder: "Cualquier protectora", maxlength: "100" });
  const province = provinceCombobox("provinceId", provinces.provinces);
  const provinceValue = (): string => String(new FormData(form).get("provinceId") ?? "");
  const form = h(
    "form",
    { class: "search-bar", role: "search", "aria-label": "Buscar protectoras" },
    searchSegment("Nombre", name),
    searchSegment("Provincia", province.root, province.input),
  );
  const count = h("p", { class: "muted" }, "");
  const results = h("div", { class: "shelter-grid" });

  let request = 0;
  const load = async (): Promise<void> => {
    const mine = ++request;
    try {
      const { shelters } = await searchShelters(name.value.trim(), provinceValue());
      if (mine !== request) return;
      count.textContent = shelters.length === 1 ? "1 protectora" : `${String(shelters.length)} protectoras`;
      results.replaceChildren(
        ...(shelters.length === 0 ? [notice("info", "No hay protectoras que cumplan los filtros.", "Prueba con otro nombre o provincia.")] : shelters.map((shelter) => shelterCard(shelter, onOpen))),
      );
    } catch (error) {
      if (mine !== request) return;
      count.textContent = "";
      results.replaceChildren(notice("error", error instanceof ApiError ? error.message : "No se han podido cargar las protectoras."));
    }
  };

  let typing: ReturnType<typeof setTimeout> | undefined;
  name.addEventListener("input", () => {
    clearTimeout(typing);
    typing = setTimeout(() => void load(), 300);
  });
  form.addEventListener("change", (event) => {
    if (event.target !== name) void load();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void load();
  });
  void load();
  return [h("div", { class: "search-bar-row" }, form), count, results];
}

/** CU-13 · /protectoras: search for shelters (RN-69). */
export async function renderShelterSearch(root: HTMLElement): Promise<void> {
  const user = await loggedIn();
  if (!user) return;

  let content: Node[];
  try {
    content = shelterSearchContent(await getProvinces());
  } catch (error) {
    content = [notice("error", error instanceof ApiError ? error.message : "No se han podido cargar las protectoras.")];
  }

  document.title = "Protectoras · Lagun";
  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("h1", { class: "display" }, "Protectoras"),
      h("p", { class: "page-lead" }, "Busca protectoras por nombre o provincia y conoce a sus mascotas."),
      exploreTabs("shelters", user.role),
      ...content,
    ]),
  );
}

function contactRow(label: string, value: string | null): HTMLElement | null {
  return value ? h("div", { class: "facts__item" }, h("dt", {}, label), h("dd", {}, value)) : null;
}

function profileContent({ shelter, block, pets }: ShelterPageResponse, favorites: Set<number> | null): Node[] {
  // RN-73: adopters get the heart on each card, as in the gallery.
  const message = h("div", {});
  const card = (pet: ShelterPageResponse["pets"][number]): HTMLElement => {
    const base = petCard(pet, null, false);
    if (!favorites) return base;
    return h("div", { class: "pet-card-wrap" }, base, favoriteButton(pet.id, favorites.has(pet.id), (text) => message.replaceChildren(notice("error", text))));
  };
  return [
    h(
      "section",
      { class: "card shelter-header" },
      avatar(shelter.name, shelter.logoUrl, "--large"),
      h(
        "div",
        {},
        h("h1", { class: "display" }, shelter.name),
        h("p", { class: "muted" }, `${shelter.locality} (${shelter.provinceName})`),
        validatedBadge(),
      ),
    ),
    // RN-149: neutral notice while the shelter restricts this adopter's access.
    block ? notice("warning", "Acceso restringido", blockNoticeText(shelter.name, block.endsAt)) : null,
    h(
      "div",
      { class: "shelter-info" },
      h("section", { class: "card" }, h("h2", { class: "overline" }, "Sobre la protectora"), h("p", { class: "profile__description" }, shelter.description ?? "Esta protectora aún no ha añadido una descripción.")),
      h(
        "section",
        { class: "card" },
        h("h2", { class: "overline" }, "Contacto"),
        h(
          "dl",
          { class: "contact-list" },
          contactRow("Dirección", `${shelter.address} · ${shelter.locality}`),
          contactRow("Teléfono", shelter.phone),
          contactRow("Email", shelter.contactEmail),
          contactRow("Web", shelter.website),
          contactRow("Horario", shelter.openingHours),
        ),
      ),
    ),
    block
      ? null
      : h(
          "section",
          {},
          h("h2", { class: "section-title" }, "Mascotas disponibles ", h("span", { class: "section-title__count" }, `(${String(pets.length)})`)),
          message,
          pets.length === 0
            ? notice("info", "Esta protectora no tiene mascotas disponibles ahora mismo.")
            : h("div", { class: "pet-grid" }, ...pets.map(card)),
        ),
    // CU-36: report this shelter to the administrator; a quiet link at the foot (flow 2).
    h(
      "p",
      { class: "page-foot" },
      h("a", { class: "page-foot__link", href: `/incidencias/nueva?usuario=${String(shelter.id)}` }, "Abrir una incidencia sobre esta protectora"),
    ),
  ].filter((node): node is HTMLElement => node !== null);
}

/** CU-13 · /protectoras/:id: a shelter's profile and its pets. */
export async function renderShelterProfile(root: HTMLElement, params: RouteParams): Promise<void> {
  const user = await loggedIn();
  if (!user) return;

  let content: Node[];
  try {
    const favorites =
      user.role === "ADOPTER" ? listFavorites().then(({ favorites: list }) => new Set(list.map((f) => f.id)), () => new Set<number>()) : null;
    const [page, favoriteIds] = await Promise.all([getShelterPage(Number(params["id"])), favorites]);
    document.title = `${page.shelter.name} · Lagun`;
    content = profileContent(page, favoriteIds);
  } catch (error) {
    content = [notice("error", error instanceof ApiError ? error.message : "No se ha podido cargar la protectora.")];
  }

  mount(root, appLayout(user, navFor(user.role), [h("a", { class: "back-link", href: "/protectoras" }, "← Volver a protectoras"), ...content]));
}
