import type { Candidate, Household } from "../../shared/api.js";
import { currentUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { approveAdoption, listCandidates, rejectAdoption } from "../api/adoptions.js";
import { appLayout } from "../components/app-layout.js";
import { confirmDialog, reasonDialog } from "../components/dialog.js";
import { icon } from "../components/icons.js";
import { navFor } from "../components/nav.js";
import { notice } from "../components/notice.js";
import { approvalBody } from "../dialog-text.js";
import { h, mount } from "../dom.js";
import { householdSentence } from "../household-summary.js";
import { navigate, type RouteParams } from "../router.js";

const DATE = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "long", year: "numeric" });
const SHORT = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "long" });
const HOUSING: Record<string, string> = { APARTMENT: "Piso", HOUSE: "Casa", OTHER: "Otro" };
const TENURE: Record<string, string> = { OWNED: "En propiedad", RENTED: "De alquiler", RENT_TO_OWN: "Alquiler con opción a compra" };
const yesNo = (value: boolean | null | undefined): string => (value === null || value === undefined ? "—" : value ? "Sí" : "No");
const errorText = (error: unknown, fallback: string): string => (error instanceof ApiError ? error.message : fallback);

/** RN-27: the household data as label–value rows. */
export function householdList(household: Household): HTMLElement {
  const rows: [string, string][] = [
    ["Vivienda", `${HOUSING[household.housingType ?? ""] ?? "—"} · ${TENURE[household.housingTenure ?? ""] ?? "—"}`],
    ["Jardín o terraza", yesNo(household.hasOutdoorSpace)],
    ["Personas en casa", household.householdMembers === null ? "—" : String(household.householdMembers)],
    ["Niños", yesNo(household.hasChildren)],
    ["Otras mascotas", household.hasOtherPets && household.otherPetsDescription ? `Sí: ${household.otherPetsDescription}` : yesNo(household.hasOtherPets)],
    ["Experiencia previa", yesNo(household.hasPetExperience)],
    // Neutral wording: this list does not know the pet's sex (flow 6 asked for agreement).
    ["Horas al día sin compañía", household.hoursAlonePerDay === null ? "—" : String(household.hoursAlonePerDay)],
  ];
  return h("dl", { class: "candidate__data" }, ...rows.flatMap(([label, value]) => [h("dt", {}, label), h("dd", {}, value)]));
}

/** T-47: ready-made reasons to reject an adoption request (the adopter reads them). */
const REJECT_REASONS = [
  "Necesita un hogar con más espacio o con jardín.",
  "Necesita a alguien que pase más tiempo en casa.",
  "No es compatible con otros animales o con niños pequeños.",
];

/** `otherCandidates`: the pet's other pending requests (RN-124: they become not selected). */
function candidateCard(candidate: Candidate, petName: string, otherCandidates: number, onDone: () => void): HTMLElement {
  const message = h("div", { "aria-live": "polite" });
  // Flow 6: choosing is the final action, without one orange per column; rejecting stays quieter.
  const approve = h("button", { type: "button", class: `button ${otherCandidates === 0 ? "button--primary" : "button--secondary"}` }, `Elegir a ${candidate.name}`);
  // 30/11/2026: rejecting is a button too, in the soft red edge used for "Cancelar visita".
  const reject = h("button", { type: "button", class: "button button--danger-soft" }, "Rechazar solicitud");
  const fail = (error: unknown): void => {
    approve.disabled = false;
    reject.disabled = false;
    message.replaceChildren(notice("error", errorText(error, "No se ha podido guardar la decisión.")));
  };
  approve.addEventListener("click", () => {
    void confirmDialog({
      title: `¿Elegir a ${candidate.name}?`,
      body: approvalBody(candidate.name, petName, otherCandidates),
      confirmLabel: `Elegir a ${candidate.name}`,
      tone: "default",
    }).then((ok) => {
      if (!ok) return;
      approve.disabled = true;
      approveAdoption(candidate.adoptionId).then(onDone, fail);
    });
  });
  reject.addEventListener("click", () => {
    // RN-123: the reason is required (the dialog and the server check it).
    void reasonDialog({
      title: `¿Rechazar la solicitud de ${candidate.name}?`,
      body: `Su solicitud para adoptar a ${petName} quedará rechazada y le enviaremos el motivo.`,
      label: "Motivo del rechazo",
      required: true,
      emptyError: "Indica el motivo del rechazo.",
      quickReasons: REJECT_REASONS,
      confirmLabel: "Rechazar solicitud",
      tone: "danger",
    }).then((reason) => {
      if (reason === null) return;
      reject.disabled = true;
      rejectAdoption(candidate.adoptionId, { reason }).then(onDone, fail);
    });
  });

  const hh = candidate.household;
  const canAfford = candidate.answers.canAffordCosts;
  /*
   * T-47 layout (30/11/2026): who, then their own words (the most human part, so it leads), then the
   * household in the same sentences the adopter saw in "Así te ven las protectoras", and one bar of
   * actions: getting to know them on the left, the decision on the right. 2/12/2026: in a wide card
   * the dates go beside the name, and their words and their home side by side; rejecting goes last.
   */
  return h(
    "article",
    { class: "card candidate" },
    h(
      "header",
      { class: "candidate__head" },
      h("span", { class: "candidate__avatar", "aria-hidden": "true" }, candidate.name.charAt(0).toUpperCase()),
      h(
        "div",
        { class: "candidate__who" },
        h("h2", { class: "candidate__name" }, candidate.name),
        h(
          "p",
          { class: "candidate__contact" },
          `${candidate.locality} (${candidate.provinceName}) · `,
          h("a", { href: `mailto:${candidate.email}` }, candidate.email),
          " · ",
          h("a", { href: `tel:${candidate.phone.replace(/\s+/g, "")}` }, candidate.phone),
        ),
      ),
      h(
        "ul",
        { class: "candidate__timeline" },
        h("li", {}, icon("calendar", 16), `Visitó a ${petName} el ${SHORT.format(new Date(candidate.visitedAt))}`),
        h("li", {}, icon("document", 16), `Solicitud del ${DATE.format(new Date(candidate.requestedAt))}`),
      ),
    ),
    h(
      "div",
      { class: "candidate__body" },
      h(
        "section",
        { class: "candidate__block" },
        h("h3", { class: "candidate__subtitle" }, "Lo que nos cuenta"),
        h("blockquote", { class: "candidate__quote" }, h("p", {}, candidate.answers.reason ?? "Sin respuesta")),
        // RN-207: the icon and its colour follow the answer (yes, no, or not answered: no icon).
        canAfford === null || canAfford === undefined
          ? h("p", { class: "candidate__fact" }, "No dice si puede hacerse cargo de los gastos")
          : h(
              "p",
              { class: `candidate__fact candidate__fact--${canAfford ? "yes" : "no"}` },
              icon(canAfford ? "check" : "close", 16),
              canAfford ? "Puede hacerse cargo de los gastos" : "No puede hacerse cargo de los gastos",
            ),
      ),
      h(
        "section",
        { class: "candidate__block" },
        h("h3", { class: "candidate__subtitle" }, "Su hogar"),
        h("p", { class: "candidate__home" }, householdSentence(hh) ?? "No ha contado nada de su hogar."),
        hh.hasOtherPets && hh.otherPetsDescription ? h("p", { class: "candidate__pets" }, h("strong", {}, "Sus otras mascotas: "), hh.otherPetsDescription) : null,
      ),
    ),
    message,
    h(
      "div",
      { class: "candidate__bar" },
      h(
        "div",
        { class: "candidate__know" },
        h("a", { class: "button button--secondary button--small", href: `/protectora/adoptantes/${String(candidate.adopterId)}` }, icon("user", 16), "Ver perfil y notas"),
        h("a", { class: "button button--secondary button--small", href: "/mensajes" }, icon("chat", 16), "Abrir chat"),
      ),
      h("div", { class: "candidate__actions" }, approve, reject),
    ),
  );
}

/** CU-28, CU-29 · /protectora/mascotas/:id/candidatos: compare the pending requests and decide. */
export async function renderShelterCandidates(root: HTMLElement, params: RouteParams): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  if (user.role !== "SHELTER") {
    navigate("/inicio", { replace: true });
    return;
  }

  const petId = Number(params["id"]);
  let title = "Candidatos";
  let body: Node[];
  try {
    const { pet, candidates } = await listCandidates(petId);
    title = `Candidatos para ${pet.name}`;
    document.title = `${title} · Lagun`;
    body =
      candidates.length === 0
        ? [notice("info", `${pet.name} no tiene solicitudes de adopción pendientes.`)]
        : [h("div", { class: "candidate-list" }, ...candidates.map((candidate) => candidateCard(candidate, pet.name, candidates.length - 1, () => void renderShelterCandidates(root, params))))];
  } catch (error) {
    body = [notice("error", errorText(error, "No se han podido cargar los candidatos."))];
  }

  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("a", { class: "back-link", href: `/protectora/mascotas/${String(petId)}` }, "← Volver a la mascota"),
      h("h1", { class: "display" }, title),
      h("p", { class: "page-lead" }, "Compara las solicitudes con los datos de cada hogar y elige a la familia que mejor encaja."),
      ...body,
    ]),
  );
}
