import type { DiscoverResponse, GalleryPet } from "../../shared/api.js";
import { currentUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { discardPet, favoritePet, getDiscover, undoDiscard } from "../api/discover.js";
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
import { exploreTabs } from "./gallery.js";
import { modeSwitch } from "../components/mode-switch.js";

const SIZE_LABELS: Record<GalleryPet["size"], string> = { SMALL: "Pequeño", MEDIUM: "Mediano", LARGE: "Grande" };
const SEX_LABELS: Record<GalleryPet["sex"], string> = { MALE: "Macho", FEMALE: "Hembra" };

/** How far (px) the card has to be dragged to count as a swipe. */
const SWIPE_DISTANCE = 120;
/** From this distance the card shows which way the decision goes. */
const HINT_DISTANCE = 40;

const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Flow 2 · T-47(3): the card leaves towards the side of the decision, then the action runs. */
function leave(card: HTMLElement, side: "left" | "right", then: () => void): void {
  if (reducedMotion()) {
    then();
    return;
  }
  card.classList.add(`swipe-card--out-${side}`);
  card.style.transform = "";
  window.setTimeout(then, 220);
}

function swipeCard(pet: GalleryPet): HTMLElement {
  return h(
    "article",
    { class: "card swipe-card" },
    pet.photoUrl
      ? h("img", { class: "swipe-card__photo", src: pet.photoUrl, alt: `Foto de ${pet.name}`, draggable: "false" })
      : petPlaceholder("swipe-card__photo pet-card__photo--empty"),
    h(
      "div",
      { class: "swipe-card__info" },
      h("p", { class: "swipe-card__shelter" }, shelterName(pet.shelterName, pet.shelterLogoUrl)),
      h("h2", { class: "swipe-card__name" }, pet.name),
      h("p", { class: "pet-card__traits" }, `${ageLabel(pet.birthDate)} · ${SEX_LABELS[pet.sex]} · ${SIZE_LABELS[pet.size]}`),
      h("a", { class: "button button--primary button--small", href: `/mascotas/${String(pet.id)}` }, "Ver ficha"),
    ),
    // While dragging: which way the decision goes, in words as well as colour.
    h("span", { class: "swipe-card__verdict swipe-card__verdict--discard", "aria-hidden": "true" }, icon("close", 18), "Ahora no"),
    h("span", { class: "swipe-card__verdict swipe-card__verdict--favorite", "aria-hidden": "true" }, icon("heart", 18), "Favorito"),
  );
}

/** CU-10: one pet at a time; swipe (or buttons / arrow keys) left to discard, right to favourite. */
function discoverContent(initial: DiscoverResponse): HTMLElement {
  const area = h("div", { class: "discover" });
  let busy = false;
  // The card is on its way out (T-47(3)): a second press must not start a second action.
  let leaving = false;
  // RN-191: only the discard just made can be undone, so the button shows right after it.
  let undoPetId: number | null = null;

  const run = async (action: () => Promise<DiscoverResponse>, undoable: number | null): Promise<void> => {
    if (busy) return;
    busy = true;
    try {
      const next = await action();
      undoPetId = undoable;
      draw(next);
    } catch (error) {
      undoPetId = null;
      draw(await getDiscover().catch(() => initial), notice("error", error instanceof ApiError ? error.message : "No se ha podido guardar."));
    } finally {
      busy = false;
    }
  };

  const draw = (state: DiscoverResponse, message?: Node): void => {
    const { pet } = state;
    const undoButton =
      undoPetId === null
        ? null
        : h("button", { type: "button", class: "button button--secondary button--small" }, "↶ Deshacer");
    const lastDiscard = undoPetId;
    undoButton?.addEventListener("click", () => {
      if (lastDiscard !== null && !leaving) void run(() => undoDiscard(lastDiscard), null);
    });

    const invitation = state.hasPreferences
      ? null
      : notice(
          "info",
          "Aún no has rellenado el cuestionario",
          "Te mostramos todas las mascotas disponibles. Rellena tus preferencias para que te recomendemos las más compatibles.",
        );

    if (!pet) {
      area.replaceChildren(
        ...[message, invitation].filter((node): node is Node => Boolean(node)),
        emptyState({
          illustration: "compass",
          title: "Ya has conocido a todas las mascotas compatibles",
          text: "Vuelve más adelante para ver las nuevas. Mientras, repasa tus favoritas o mira la galería completa.",
          action: { label: "Ver mis favoritas", href: "/favoritos" },
          secondary: { label: "Ver la galería", href: "/mascotas" },
          open: true,
        }),
        h("div", { class: "discover__footer" }, undoButton, h("a", { href: "/perfil/preferencias" }, "Editar preferencias")),
      );
      return;
    }

    const card = swipeCard(pet);
    const decide = (side: "left" | "right", action: () => Promise<DiscoverResponse>, undoable: number | null): void => {
      if (busy || leaving) return;
      leaving = true;
      leave(card, side, () => {
        leaving = false;
        void run(action, undoable);
      });
    };
    const discard = (): void => {
      decide("left", () => discardPet(pet.id), pet.id);
    };
    const favorite = (): void => {
      decide("right", () => favoritePet(pet.id), null);
    };

    // Drag the card: far enough left discards, far enough right favourites.
    let startX: number | null = null;
    card.addEventListener("pointerdown", (event) => {
      if (event.target instanceof Element && event.target.closest("a")) return;
      startX = event.clientX;
      card.setPointerCapture(event.pointerId);
    });
    card.addEventListener("pointermove", (event) => {
      if (startX === null) return;
      const dx = event.clientX - startX;
      card.classList.add("swipe-card--dragging");
      card.style.transform = `translateX(${String(dx)}px) rotate(${String(dx / 20)}deg)`;
      card.dataset.verdict = dx <= -HINT_DISTANCE ? "discard" : dx >= HINT_DISTANCE ? "favorite" : "";
      // 1/12/2026: the side the card is heading to lights up too ("you are leaving it here").
      stage.dataset.lean = card.dataset.verdict;
    });
    card.addEventListener("pointerup", (event) => {
      if (startX === null) return;
      const dx = event.clientX - startX;
      startX = null;
      card.classList.remove("swipe-card--dragging");
      card.dataset.verdict = "";
      stage.dataset.lean = "";
      if (Math.abs(dx) < SWIPE_DISTANCE) card.style.transform = "";
      if (dx <= -SWIPE_DISTANCE) discard();
      else if (dx >= SWIPE_DISTANCE) favorite();
    });

    const discardButton = h("button", { type: "button", class: "discover__action", "aria-label": "Ahora no" }, icon("close", 26));
    const favoriteButton = h("button", { type: "button", class: "discover__action", "aria-label": "Añadir a favoritos" }, icon("heart", 26));
    discardButton.addEventListener("click", discard);
    favoriteButton.addEventListener("click", favorite);

    area.onkeydown = (event: KeyboardEvent): void => {
      if (event.key === "ArrowLeft") discard();
      if (event.key === "ArrowRight") favorite();
    };

    const stage = h(
      "div",
      { class: "discover__stage" },
      // 1/12/2026: the undo sits under "Ahora no", on the side the card just went to.
      h("div", { class: "discover__side discover__side--left" }, discardButton, h("span", { class: "overline" }, "← Ahora no"), undoButton),
      // Flow 2: the stack behind says there are more to swipe.
      h(
        "div",
        { class: "swipe-stack" },
        ...Array.from({ length: Math.min(Math.max(state.remaining - 1, 0), 2) }, (_, index) =>
          h("div", { class: `swipe-stack__ghost swipe-stack__ghost--${String(index + 1)}`, "aria-hidden": "true" }),
        ),
        card,
      ),
      h("div", { class: "discover__side discover__side--right" }, favoriteButton, h("span", { class: "overline" }, "Favorito →")),
    );

    area.replaceChildren(
      ...[message, invitation].filter((node): node is Node => Boolean(node)),
      stage,
      h(
        "p",
        { class: "muted discover__hint" },
        "Arrastra la tarjeta o pulsa los botones. Con el teclado, llega aquí con el tabulador y usa las flechas: ← ahora no · favorito →",
      ),
      h(
        "div",
        { class: "discover__footer" },
        h(
          "span",
          { class: "muted" },
          state.hasPreferences
            ? `${state.remaining === 1 ? "Queda 1 mascota compatible" : `Quedan ${String(state.remaining)} mascotas compatibles`} con tus preferencias · `
            : `${state.remaining === 1 ? "Queda 1 mascota" : `Quedan ${String(state.remaining)} mascotas`} · `,
          h("a", { href: "/perfil/preferencias" }, state.hasPreferences ? "Editar preferencias" : "Rellenar el cuestionario"),
        ),
      ),
    );
  };

  area.tabIndex = 0;
  area.setAttribute("aria-label", "Modo descubrir: flecha izquierda para dejarla para otro momento, flecha derecha para favorito");
  draw(initial);
  return area;
}

/** CU-10 · /descubrir */
export async function renderDiscover(root: HTMLElement): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  if (user.role !== "ADOPTER") {
    navigate("/inicio", { replace: true });
    return;
  }

  let content: Node;
  try {
    content = discoverContent(await getDiscover());
  } catch (error) {
    content = notice("error", error instanceof ApiError ? error.message : "No se ha podido cargar el modo descubrir.");
  }

  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("h1", { class: "display" }, "Descubrir"),
      // T-56: right after the title, where it shows on tablets and phones (on desktop it is fixed at the bottom).
      modeSwitch("discover"),
      h("p", { class: "page-lead" }, "Mascotas compatibles contigo, una a una."),
      exploreTabs("discover"),
      content,
    ]),
  );
}
