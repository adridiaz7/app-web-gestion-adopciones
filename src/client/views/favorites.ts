import type { FavoritePet, GalleryPet, PetStatus } from "../../shared/api.js";
import { currentUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { addFavorite, listDiscards, listFavorites, recoverDiscard, removeFavorite } from "../api/favorites.js";
import { ageLabel } from "../age.js";
import { appLayout } from "../components/app-layout.js";
import { navFor } from "../components/nav.js";
import { emptyState } from "../components/empty-state.js";
import { icon } from "../components/icons.js";
import { notice } from "../components/notice.js";
import { shelterName } from "../components/shelter-avatar.js";
import { petPlaceholder } from "../components/pet-placeholder.js";
import { h, mount } from "../dom.js";
import { navigate } from "../router.js";
import { statusBadge } from "../components/status-badge.js";
import { processMini, stillHolds } from "../components/process-status.js";
import { listMyAdoptions } from "../api/adoptions.js";
import { listMyVisits } from "../api/visits.js";
import { processStatus, type ProcessInput } from "../process-status.js";

type ProcessLists = Pick<ProcessInput, "visits" | "adoptions">;

const STATUS_LABELS: Record<Exclude<PetStatus, "AVAILABLE">, string> = { RESERVED: "Reservada", ADOPTED: "Adoptada", UNLISTED: "De baja" };
const SIZE_LABELS: Record<GalleryPet["size"], string> = { SMALL: "Pequeño", MEDIUM: "Mediano", LARGE: "Grande" };
const SEX_LABELS: Record<GalleryPet["sex"], string> = { MALE: "Macho", FEMALE: "Hembra" };

/**
 * A card with an action below (a discard's "Recuperar") or a heart on the photo (a favourite, the
 * same heart as in the gallery); only available pets link to their profile (RN-188, CU-11).
 */
function listCard(pet: GalleryPet, status: PetStatus, action: HTMLButtonElement | null, process: HTMLElement | null = null, heart: HTMLElement | null = null): HTMLElement {
  const photo = pet.photoUrl
    ? h("img", { class: "pet-card__photo", src: pet.photoUrl, alt: `Foto de ${pet.name}`, loading: "lazy" })
    : petPlaceholder("pet-card__photo pet-card__photo--empty");
  // T-47: the adopter's own process with the pet, if any, says more than the pet's status. On the
  // photo, centred at the bottom (30/11/2026), so every card's text starts at the same height.
  const badge = process ?? (status === "AVAILABLE" ? null : statusBadge("pet", status, STATUS_LABELS[status]));
  const media = h("div", { class: "pet-card__media" }, photo, badge ? h("span", { class: "pet-card__overlay" }, badge) : null);
  const body = h(
    "div",
    { class: "pet-card__body" },
    h("h2", { class: "pet-card__name" }, pet.name),
    h("p", { class: "muted" }, pet.breedName),
    h("p", { class: "pet-card__traits" }, `${ageLabel(pet.birthDate)} · ${SEX_LABELS[pet.sex]} · ${SIZE_LABELS[pet.size]}`),
    h("p", { class: "pet-card__place" }, shelterName(pet.shelterName, pet.shelterLogoUrl), h("span", {}, ` · ${pet.provinceName}`)),
  );
  const top = status === "AVAILABLE" ? h("a", { class: "pet-card__link", href: `/mascotas/${String(pet.id)}` }, media, body) : h("div", {}, media, body);
  // T-47 (30/11/2026): a favourite has no button row: the card opens the profile and the heart removes it.
  return h("article", { class: "card pet-card" }, top, action ? h("div", { class: "pet-card__actions" }, action) : null, heart);
}

/**
 * T-47: the mini process of each favourite, by pet id; left out when the pet's own status badge
 * already says it all, or when the server does not confirm the step (RN-118: a no-show, a block).
 */
async function favoriteMinis(favorites: FavoritePet[], lists: ProcessLists | null): Promise<Map<number, HTMLElement>> {
  const minis = new Map<number, HTMLElement>();
  if (!lists) return minis;
  await Promise.all(
    favorites.map(async (pet) => {
      const status = processStatus({ pet: { id: pet.id, name: pet.name, sex: pet.sex, status: pet.status }, ...lists });
      if (!status || ["NOT_STARTED", "RESERVED_OTHER", "ADOPTED_OTHER"].includes(status.step)) return;
      const mini = processMini(status);
      if (mini && (await stillHolds(status.step, pet.id))) minis.set(pet.id, mini);
    }),
  );
  return minis;
}

function favoritesContent(initialFavorites: FavoritePet[], initialDiscards: GalleryPet[], minis: Map<number, HTMLElement>): Node[] {
  let favorites = initialFavorites;
  let discards = initialDiscards;
  const message = h("div", {});
  const fail = (error: unknown): void =>
    message.replaceChildren(notice("error", error instanceof ApiError ? error.message : "No se ha podido guardar el cambio."));

  const favoriteGrid = h("div", { class: "pet-grid" });
  const discardGrid = h("div", { class: "pet-grid" });
  const favoriteCount = h("p", { class: "gallery-count" });
  const discardCount = h("span", { class: "section-title__count" });

  // Flow 4: removing a favourite can be undone right away.
  const undoFor = (pet: FavoritePet, index: number): void => {
    const undo = h("button", { type: "button", class: "button button--secondary button--small" }, "Deshacer");
    undo.addEventListener("click", () => {
      undo.disabled = true;
      addFavorite(pet.id).then(() => {
        favorites = [...favorites.slice(0, index), pet, ...favorites.slice(index)];
        message.replaceChildren();
        drawFavorites();
      }, fail);
    });
    message.replaceChildren(h("div", { class: "undo-bar", role: "status" }, h("span", {}, `Has quitado a ${pet.name} de tus favoritas.`), undo));
    // The heart that had the focus is gone: the keyboard goes on from "Deshacer".
    undo.focus();
  };

  const drawFavorites = (): void => {
    favoriteCount.textContent = favorites.length === 1 ? "1 favorita" : `${String(favorites.length)} favoritas`;
    favoriteGrid.replaceChildren(
      ...(favorites.length === 0
        ? [
            emptyState({
              illustration: "heart",
              title: "Todavía no tienes favoritas",
              text: "Cuando una mascota te guste, pulsa su corazón y la guardaremos aquí para que no la pierdas de vista.",
              action: { label: "Descubrir mascotas", href: "/descubrir" },
              secondary: { label: "Ver la galería", href: "/mascotas" },
            }),
          ]
        : favorites.map((pet) => {
            // The gallery's heart, filled: pressing it removes the favourite (and it can be undone).
            const remove = h("button", { type: "button", class: "favorite-heart", "aria-pressed": "true", "aria-label": `Quitar a ${pet.name} de favoritos` }, icon("heart", 20));
            remove.addEventListener("click", () => {
              remove.disabled = true;
              const index = favorites.findIndex((f) => f.id === pet.id);
              removeFavorite(pet.id).then(() => {
                favorites = favorites.filter((f) => f.id !== pet.id);
                drawFavorites();
                undoFor(pet, index);
              }, (error: unknown) => {
                // The heart can be pressed again after a failure.
                remove.disabled = false;
                fail(error);
              });
            });
            return listCard(pet, pet.status, null, minis.get(pet.id) ?? null, remove);
          })),
    );
  };

  const drawDiscards = (): void => {
    discardCount.textContent = ` (${String(discards.length)})`;
    discardGrid.replaceChildren(
      ...(discards.length === 0
        ? [h("p", { class: "muted" }, "No has dejado ninguna mascota para otro momento.")]
        : discards.map((pet) => {
            const recover = h("button", { type: "button", class: "button button--secondary button--small" }, "Recuperar");
            recover.addEventListener("click", () => {
              recover.disabled = true;
              recoverDiscard(pet.id).then(() => {
                discards = discards.filter((d) => d.id !== pet.id);
                drawDiscards();
              }, fail);
            });
            return listCard(pet, "AVAILABLE", recover);
          })),
    );
  };

  drawFavorites();
  drawDiscards();
  return [
    favoriteCount,
    message,
    favoriteGrid,
    // Flow 4: the discarded pets stay folded away.
    h(
      "details",
      { class: "discards" },
      h("summary", { class: "discards__toggle" }, h("span", { class: "discards__title" }, "Para otro momento"), discardCount),
      h("p", { class: "muted" }, "Si recuperas una mascota, puede volver a aparecer en el modo descubrir."),
      discardGrid,
    ),
  ];
}

/** CU-12 · /favoritos */
export async function renderFavorites(root: HTMLElement): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  if (user.role !== "ADOPTER") {
    navigate("/inicio", { replace: true });
    return;
  }

  let content: Node[];
  try {
    const [{ favorites }, { discards }, lists] = await Promise.all([
      listFavorites(),
      listDiscards(),
      // T-47: without the lists, the cards just show the pet's status.
      Promise.all([listMyVisits(), listMyAdoptions()]).then(
        ([v, a]): ProcessLists => ({ visits: v.visits, adoptions: a.adoptions }),
        () => null,
      ),
    ]);
    content = favoritesContent(favorites, discards, await favoriteMinis(favorites, lists));
  } catch (error) {
    content = [notice("error", error instanceof ApiError ? error.message : "No se han podido cargar tus favoritos.")];
  }

  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("h1", { class: "display" }, "Favoritos"),
      h("p", { class: "page-lead" }, "Las mascotas que has guardado para no perderlas de vista."),
      ...content,
    ]),
  );
}
