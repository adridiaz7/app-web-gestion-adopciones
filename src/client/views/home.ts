import { listShelters, getStats } from "../api/admin.js";
import { currentUser } from "../api/auth.js";
import { listIncidents } from "../api/incidents.js";
import { icon, type IconName } from "../components/icons.js";
import { listMyAdoptions } from "../api/adoptions.js";
import { getPreferences } from "../api/preferences.js";
import { listMyVisits } from "../api/visits.js";
import { appLayout } from "../components/app-layout.js";
import { emptyState } from "../components/empty-state.js";
import { navFor } from "../components/nav.js";
import { notice } from "../components/notice.js";
import { petThumb } from "../components/pet-thumb.js";
import { myVisitsLink, processBlock, stillHolds } from "../components/process-status.js";
import { h, mount } from "../dom.js";
import { loadName } from "../components/profile-card.js";
import { byUrgency, homeSummary } from "../home-order.js";
import { homeTiles, YOUR_TURN_ID, YOUR_TURN_STEPS, type HomeTileKey } from "../home-tiles.js";
import { listConversations } from "../api/chat.js";
import { listFavorites } from "../api/favorites.js";
import { glanceBoard } from "../components/glance-board.js";
import { processByPet, type PetProcess, type ProcessStep } from "../process-status.js";
import { navigate } from "../router.js";

/** /inicio: start page of the logged-in area. The sections of each role arrive with their tasks. */
export async function renderHome(root: HTMLElement): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  // T-58: the shelter's start page is its inbox.
  if (user.role === "SHELTER") {
    navigate("/protectora/solicitudes", { replace: true });
    return;
  }

  if (user.role !== "ADOPTER") {
    mount(root, appLayout(user, navFor(user.role), [h("h1", { class: "display" }, "Hola de nuevo"), h("p", { class: "page-lead" }, "Esto es lo que tienes pendiente."), ...(await adminInbox())]));
    return;
  }

  const [summary, name, conversations, favorites] = await Promise.all([
    adopterSummary(),
    loadName(user).catch(() => null),
    listConversations().then((r) => r.conversations, () => null),
    listFavorites().then((r) => r.favorites.length, () => null),
  ]);
  mount(
    root,
    appLayout(user, navFor(user.role), [
      // Critique of 30/11/2026: the title greets by name and the line under it says what is under way.
      h("h1", { class: "display" }, name ? `Hola, ${name}` : "Hola de nuevo"),
      ...(summary.lead ? [h("p", { class: "page-lead" }, summary.lead)] : []),
      ...homeBoard(summary.items, conversations, favorites),
      ...summary.nodes,
      // One orange per screen: with an adoption to request, the questionnaire offer steps back.
      ...(await questionnaireOffer(summary.hasPrimary)),
    ]),
  );
}

/** Flow 8: the admin's start page is an inbox, built from the APIs that already exist. */
async function adminInbox(): Promise<Node[]> {
  try {
    const [{ shelters }, { incidents }, review, { stats }] = await Promise.all([
      listShelters("PENDING"),
      listIncidents("OPEN"),
      listIncidents("IN_REVIEW"),
      getStats(),
    ]);
    const tile = (iconName: IconName, count: number, one: string, many: string, href: string, action: string): HTMLElement =>
      h(
        "article",
        { class: "card admin-tile" },
        h("span", { class: "admin-tile__icon" }, icon(iconName, 22)),
        h("p", { class: "admin-tile__count" }, String(count)),
        h("p", { class: "admin-tile__label" }, count === 1 ? one : many),
        h("a", { class: "button button--secondary button--small", href }, action),
      );
    return [
      h(
        "div",
        { class: "admin-tiles" },
        tile("shield", shelters.length, "protectora por validar", "protectoras por validar", "/admin/protectoras", "Revisar protectoras"),
        tile("alert", incidents.length, "incidencia abierta", "incidencias abiertas", "/admin/incidencias", "Ver incidencias"),
        tile("clock", review.incidents.length, "incidencia en revisión", "incidencias en revisión", "/admin/incidencias?estado=IN_REVIEW", "Seguir revisando"),
        tile("document", stats.adoptions.approved, "adopción aprobada sin entregar", "adopciones aprobadas sin entregar", "/admin/actividad", "Ver la actividad"),
      ),
    ];
  } catch {
    return [notice("error", "No hemos podido cargar lo pendiente", "Vuelve a intentarlo en un momento.")];
  }
}

/** T-47 (pulido-t47.md, flow 4 · Inicio): what is under way, grouped by who has to move next. */
const GROUPS: { title: string; steps: ProcessStep[] }[] = [
  { title: "Te toca a ti", steps: YOUR_TURN_STEPS },
  { title: "Próximas visitas", steps: ["VISIT_CONFIRMED"] },
  { title: "Esperando a la protectora", steps: ["VISIT_PENDING", "REQUESTED"] },
  { title: "Ya en casa", steps: ["ADOPTED_BY_YOU"] },
];

/** `lead`: the first item of the page, shown larger (critique of 30/11/2026: one clear "next thing"). */
function summaryItem(item: PetProcess, primary: boolean, lead: boolean): HTMLElement {
  const { status } = item;
  const action =
    status.action === "REQUEST_ADOPTION"
      ? h("a", { class: `button ${primary ? "button--primary" : "button--secondary"}`, href: `/mascotas/${String(item.petId)}/adoptar` }, "Solicitar adopción")
      : status.action === "CHAT"
        ? h("a", { class: "button button--secondary", href: "/mensajes" }, "Ir al chat")
        : status.action === "MY_VISITS"
          ? myVisitsLink()
          : null;
  return h(
    "article",
    { class: `card process-item${lead ? " process-item--lead" : ""}` },
    petThumb(item.photoUrl),
    processBlock(status, action, h("h3", { class: "process-item__name" }, h("a", { href: `/mascotas/${String(item.petId)}` }, item.petName))),
  );
}

const HOME_TILE_ICON: Record<HomeTileKey, IconName> = { todo: "home", visits: "calendar", messages: "chat", favorites: "heart" };

/**
 * T-47 (adopter home, option A, 30/11/2026): the glance board above the processes. Only when some
 * counter has something (a new adopter keeps the warm empty state alone); a counter whose data
 * could not be loaded is left out rather than shown as "Al día", and if the processes themselves
 * failed there is no board at all (the error notice speaks instead).
 */
function homeBoard(items: PetProcess[] | null, conversations: { otherName: string; unread: number }[] | null, favorites: number | null): Node[] {
  if (!items) return [];
  const tiles = homeTiles({
    items,
    unread: (conversations ?? []).map((c) => ({ shelterName: c.otherName, unread: c.unread })),
    favorites: favorites ?? 0,
  }).filter((tile) => (tile.key !== "messages" || conversations !== null) && (tile.key !== "favorites" || favorites !== null));
  if (tiles.every((tile) => tile.done)) return [];
  const board = glanceBoard(tiles.map((tile) => ({ icon: HOME_TILE_ICON[tile.key], count: tile.count, label: tile.label, hint: tile.hint, href: tile.href })), "Tu resumen, de un vistazo");
  board.classList.add("inbox-board--fit");
  return [board];
}

async function adopterSummary(): Promise<{ nodes: Node[]; hasPrimary: boolean; lead?: string | null; items: PetProcess[] | null }> {
  let items: PetProcess[];
  let hasHistory: boolean;
  try {
    const [{ visits }, { adoptions }] = await Promise.all([listMyVisits(), listMyAdoptions()]);
    hasHistory = visits.length > 0 || adoptions.length > 0;
    const all = processByPet(visits, adoptions);
    // RN-113, RN-118, RN-124: the server confirms the steps the lists cannot know.
    const keep = await Promise.all(all.map((item) => stillHolds(item.status.step, item.petId)));
    items = byUrgency(all.filter((_, index) => keep[index]));
  } catch {
    return { nodes: [notice("error", "No hemos podido cargar tus visitas y solicitudes", "Vuelve a intentarlo en un momento o míralas en Mis visitas.")], hasPrimary: false, items: null };
  }

  let primaryUsed = false;
  let leadUsed = false;
  const sections = GROUPS.map(({ title, steps }, index) => {
    const group = items.filter((item) => steps.includes(item.status.step));
    if (group.length === 0) return null;
    // The first counter of the board jumps to "Te toca a ti"; the heading takes the focus.
    const heading = index === 0 ? h("h2", { class: "home-group__title", id: YOUR_TURN_ID, tabindex: "-1" }, title) : h("h2", { class: "home-group__title" }, title);
    return h(
      "section",
      { class: "home-group" },
      heading,
      h(
        "div",
        { class: "home-group__list" },
        ...group.map((item) => {
          const primary = !primaryUsed && item.status.action === "REQUEST_ADOPTION";
          if (primary) primaryUsed = true;
          // Something already done ("Ya en casa") is never the next thing to do.
          const lead = !leadUsed && item.status.step !== "ADOPTED_BY_YOU";
          leadUsed = true;
          return summaryItem(item, primary, lead);
        }),
      ),
    );
  }).filter((node): node is HTMLElement => node !== null);

  // GROUPS order matters here: 0 "Te toca a ti", 1 "Próximas visitas", 2 "Esperando a la protectora".
  const inGroup = (index: number): number => items.filter((item) => GROUPS[index]?.steps.includes(item.status.step)).length;
  const lead = homeSummary({ yourTurn: inGroup(0), upcoming: inGroup(1), waiting: inGroup(2) });
  if (sections.length > 0) return { nodes: sections, hasPrimary: primaryUsed, lead, items };
  // G4: nothing under way → a warm start (its "Explorar mascotas" is the screen's primary button).
  return { nodes: [hasHistory ? adopterNothingNow() : adopterEmptyStart()], hasPrimary: true, items };
}

/** Visits or requests in the past, none under way now. */
function adopterNothingNow(): HTMLElement {
  return emptyState({
    illustration: "home",
    title: "Ahora mismo no tienes nada en marcha",
    text: "Tus visitas y solicitudes anteriores siguen en Mis visitas. Cuando pidas otra, te contaremos aquí cómo va.",
    action: { label: "Explorar mascotas", href: "/mascotas" },
    secondary: { label: "Ver Mis visitas", href: "/visitas" },
  });
}

function adopterEmptyStart(): HTMLElement {
  return emptyState({
    illustration: "home",
    title: "Aquí verás cómo va todo",
    text: "Cuando pidas una visita o una adopción, te contaremos aquí en qué punto está. Empieza por conocer a las mascotas que buscan hogar.",
    action: { label: "Explorar mascotas", href: "/mascotas" },
    secondary: { label: "Modo descubrir", href: "/descubrir" },
  });
}

/** RN-30: while the adopter has not filled in the questionnaire, it is offered (it is optional). */
async function questionnaireOffer(secondary = false): Promise<Node[]> {
  try {
    if ((await getPreferences()).preferences) return [];
  } catch {
    return [];
  }
  return [
    h(
      "section",
      { class: "card offer" },
      h("h2", {}, "¿Qué mascota buscas?"),
      h("p", { class: "muted" }, "Responde un cuestionario breve y opcional para que te recomendemos mascotas compatibles."),
      h("a", { class: `button ${secondary ? "button--secondary" : "button--primary"}`, href: "/perfil/preferencias" }, "Rellenar el cuestionario"),
    ),
  ];
}

/** Any address the app does not know. */
export function renderNotFound(root: HTMLElement): void {
  mount(
    root,
    h(
      "main",
      { class: "not-found" },
      h("h1", {}, "No encontramos esta página"),
      h("p", {}, "Puede que la dirección esté mal escrita o que la página ya no exista."),
      h("a", { class: "button button--primary", href: "/" }, "Ir al inicio"),
    ),
  );
}

/** /: with a session, the logged-in area; without one, the public gallery (RN-187). */
export async function renderRoot(): Promise<void> {
  navigate((await currentUser()) ? "/inicio" : "/mascotas", { replace: true });
}
