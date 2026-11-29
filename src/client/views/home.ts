import { currentUser } from "../api/auth.js";
import { listMyAdoptions } from "../api/adoptions.js";
import { getPreferences } from "../api/preferences.js";
import { listMyVisits } from "../api/visits.js";
import { appLayout } from "../components/app-layout.js";
import { emptyState } from "../components/empty-state.js";
import { navFor } from "../components/nav.js";
import { notice } from "../components/notice.js";
import { h, mount } from "../dom.js";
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

  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("p", { class: "overline" }, "Inicio"),
      h("h1", { class: "display" }, "Hola de nuevo"),
      // G4: an adopter with nothing under way gets a warm start instead of the session notice.
      user.role === "ADOPTER" && (await hasNothingUnderWay()) ? adopterEmptyStart() : notice("info", "Has iniciado sesión", `Estás dentro con ${user.email}.`),
      ...(user.role === "ADOPTER" ? await questionnaireOffer() : []),
    ]),
  );
}

/** True if the adopter has no visit and no adoption request yet (on error, assume there is something). */
async function hasNothingUnderWay(): Promise<boolean> {
  try {
    const [{ visits }, { adoptions }] = await Promise.all([listMyVisits(), listMyAdoptions()]);
    return visits.length === 0 && adoptions.length === 0;
  } catch {
    return false;
  }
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
async function questionnaireOffer(): Promise<Node[]> {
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
      h("a", { class: "button button--primary", href: "/perfil/preferencias" }, "Rellenar el cuestionario"),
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
