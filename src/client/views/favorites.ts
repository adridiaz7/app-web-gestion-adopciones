import type { FavoritePet, GalleryPet, PetStatus } from "../../shared/api.js";
import { currentUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { listDiscards, listFavorites, recoverDiscard, removeFavorite } from "../api/favorites.js";
import { ageLabel } from "../age.js";
import { appLayout } from "../components/app-layout.js";
import { navFor } from "../components/nav.js";
import { emptyState } from "../components/empty-state.js";
import { notice } from "../components/notice.js";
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

/** A card with an action button below; only available pets link to their profile (RN-188, CU-11). */
function listCard(pet: GalleryPet, status: PetStatus, action: HTMLButtonElement, process: HTMLElement | null = null): HTMLElement {
  const photo = pet.photoUrl
    ? h("img", { class: "pet-card__photo", src: pet.photoUrl, alt: `Foto de ${pet.name}`, loading: "lazy" })
    : petPlaceholder("pet-card__photo pet-card__photo--empty");
  const body = h(
    "div",
    { class: "pet-card__body" },
    // T-47: the adopter's own process with the pet, if any, says more than the pet's status.
    process ?? (status === "AVAILABLE" ? null : statusBadge("pet", status, STATUS_LABELS[status])),
    h("h2", { class: "pet-card__name" }, pet.name),
    h("p", { class: "muted" }, pet.breedName),
    h("p", { class: "muted" }, `${ageLabel(pet.birthDate)} · ${SEX_LABELS[pet.sex]} · ${SIZE_LABELS[pet.size]}`),
    h("p", { class: "pet-card__place" }, `${pet.provinceName} · ${pet.shelterName}`),
  );
  const top = status === "AVAILABLE" ? h("a", { class: "pet-card__link", href: `/mascotas/${String(pet.id)}` }, photo, body) : h("div", {}, photo, body);
  return h("article", { class: "card pet-card" }, top, h("div", { class: "pet-card__actions" }, action));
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

  const drawFavorites = (): void => {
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
            const remove = h("button", { type: "button", class: "button button--secondary button--small" }, "Quitar de favoritos");
            remove.addEventListener("click", () => {
              remove.disabled = true;
              removeFavorite(pet.id).then(() => {
                favorites = favorites.filter((f) => f.id !== pet.id);
                drawFavorites();
              }, fail);
            });
            return listCard(pet, pet.status, remove, minis.get(pet.id) ?? null);
          })),
    );
  };

  const drawDiscards = (): void => {
    discardGrid.replaceChildren(
      ...(discards.length === 0
        ? [h("p", { class: "muted" }, "No tienes mascotas descartadas.")]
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
    message,
    favoriteGrid,
    h("h2", { class: "section-title" }, "Descartadas"),
    h("p", { class: "muted" }, "Si recuperas una mascota, puede volver a aparecer en el modo descubrir."),
    discardGrid,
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
      h("p", { class: "muted" }, "Las mascotas que has guardado."),
      ...content,
    ]),
  );
}
