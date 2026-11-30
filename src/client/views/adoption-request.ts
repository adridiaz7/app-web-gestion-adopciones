import type { AdoptionRequest, Household, PetProfile } from "../../shared/api.js";
import { currentUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { getAdoptionEligibility, getHousehold, requestAdoption } from "../api/adoptions.js";
import { adoptionNoticeLink } from "../adoption-eligibility.js";
import { getPetProfile } from "../api/pets.js";
import { listMyVisits } from "../api/visits.js";
import { appLayout } from "../components/app-layout.js";
import { boolChoice, numberField as numberInput, radios as radioGroup, YES_NO } from "../components/choice-fields.js";
import { onSubmit, submitButton, textValue } from "../components/form.js";
import { icon } from "../components/icons.js";
import { navFor } from "../components/nav.js";
import { notice } from "../components/notice.js";
import { shelterName } from "../components/shelter-avatar.js";
import { h, mount } from "../dom.js";
import { navigate, type RouteParams } from "../router.js";

type Choice = [string, string];

const HOUSING: Choice[] = [["APARTMENT", "Piso"], ["HOUSE", "Casa"], ["OTHER", "Otro"]];
const TENURE: Choice[] = [["OWNED", "Es mía"], ["RENTED", "De alquiler"], ["RENT_TO_OWN", "De alquiler con opción a compra"]];

const DAY = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "long", day: "numeric", month: "long" });

/** The household questions answer to the API's `household.<field>` errors. */
const radios = (name: string, legend: string, choices: Choice[], value: string | null): HTMLElement =>
  radioGroup(name, legend, choices, value, `household.${name}`);

const numberField = (name: string, label: string, value: number | null, min: number, max: number): HTMLElement => {
  const field = numberInput(name, label, value, min, max, `household.${name}`);
  field.classList.add("field--short");
  return field;
};

const bool = boolChoice;

/** RN-117: the household answers the request needs; `true` when every one is filled in. */
function householdComplete(x: Household): boolean {
  return [x.housingType, x.hasOutdoorSpace, x.housingTenure, x.householdMembers, x.hasChildren, x.hasOtherPets, x.hasPetExperience, x.hoursAlonePerDay].every(
    (value) => value !== null && value !== undefined,
  );
}

const label = (choices: Choice[], value: string | null): string => choices.find(([v]) => v === value)?.[1] ?? "Sin responder";
const yesNo = (value: boolean | null): string => (value === null ? "Sin responder" : value ? "Sí" : "No");

/** Flow 3: the household as a short summary, the fields stay one click away. */
function householdSummary(x: Household, petName: string, alone: string): HTMLElement {
  const rows: [string, string][] = [
    ["Vivienda", `${label(HOUSING, x.housingType)} · ${label(TENURE, x.housingTenure)}`],
    ["Jardín o terraza", yesNo(x.hasOutdoorSpace)],
    ["Personas en casa", x.householdMembers === null ? "Sin responder" : String(x.householdMembers)],
    ["Niños", yesNo(x.hasChildren)],
    ["Otras mascotas", x.hasOtherPets ? (x.otherPetsDescription ?? "Sí") : yesNo(x.hasOtherPets)],
    ["Has tenido mascotas", yesNo(x.hasPetExperience)],
    [`Horas que ${petName} pasaría ${alone}`, x.hoursAlonePerDay === null ? "Sin responder" : String(x.hoursAlonePerDay)],
  ];
  return h("dl", { class: "facts household-summary" }, ...rows.map(([dt, dd]) => h("div", { class: "facts__item" }, h("dt", {}, dt), h("dd", {}, dd))));
}

/** Flow 3: what happens after sending (RN-124, RN-126, RN-206). */
function whatNext(pet: PetProfile): HTMLElement {
  const him = pet.sex === "FEMALE" ? "reservada" : "reservado";
  return h(
    "section",
    { class: "card what-next", "aria-labelledby": "what-next-title" },
    h("h2", { class: "what-next__title", id: "what-next-title" }, "Qué pasa después"),
    h(
      "ol",
      { class: "what-next__steps" },
      h("li", {}, `La protectora revisa a quienes han pedido adoptar a ${pet.name}.`),
      h("li", {}, `Si te elige, ${pet.name} queda ${him} para ti.`),
      h("li", {}, "Acordáis la entrega por el chat."),
      h("li", {}, "El contrato y la posible tasa de adopción se acuerdan con la protectora."),
    ),
    h("p", { class: "what-next__privacy" }, icon("shield", 16), "Tus respuestas solo las ve esta protectora."),
  );
}

/**
 * CU-27, RN-207 · /mascotas/:id/adoptar: first the household data of the profile, already
 * filled in, required (RN-117) and editable here (saved in the profile); then two optional
 * questions.
 */
export async function renderAdoptionRequest(root: HTMLElement, params: RouteParams): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  if (user.role !== "ADOPTER") {
    navigate("/inicio", { replace: true });
    return;
  }

  const petId = Number(params["id"]);
  document.title = "Solicitar la adopción · Lagun";
  let body: Node[];
  try {
    const [{ pet }, { household }, { eligibility }, visits] = await Promise.all([
      getPetProfile(petId),
      getHousehold(),
      getAdoptionEligibility(petId),
      listMyVisits().then((r) => r.visits, () => []),
    ]);
    if (!eligibility.canRequest) {
      // T-52: the same notice as in the profile, instead of a form that would be rejected.
      const link = eligibility.reason ? adoptionNoticeLink(eligibility.reason) : null;
      mount(
        root,
        appLayout(user, navFor(user.role), [
          h("a", { class: "back-link", href: `/mascotas/${String(petId)}` }, "← Volver a la ficha"),
          h("h1", { class: "display" }, "Solicitar la adopción"),
          notice("info", eligibility.message ?? "Ahora no puedes solicitar esta adopción."),
          ...(link ? [h("a", { class: "button button--secondary", href: link.href }, link.label)] : []),
        ]),
      );
      return;
    }
    document.title = `Adoptar a ${pet.name} · Lagun`;
    const alone = pet.sex === "FEMALE" ? "sola" : "solo";
    const h0: Household = household;

    // "Si las hay, cuéntanos cuáles" only shows after "Sí" (flow 3).
    const otherPets = h("textarea", { id: "field-otherPetsDescription", name: "otherPetsDescription", rows: "2", maxlength: "500" });
    otherPets.value = h0.otherPetsDescription ?? "";
    const otherPetsField = h(
      "div",
      { class: "field", "data-field": "household.otherPetsDescription", hidden: h0.hasOtherPets !== true },
      h("label", { for: "field-otherPetsDescription" }, "Cuéntanos cuáles (opcional)"),
      otherPets,
      h("p", { class: "field__error" }),
    );
    const otherPetsChoice = radios("hasOtherPets", "¿Hay otras mascotas en casa?", YES_NO, bool(h0.hasOtherPets));
    otherPetsChoice.addEventListener("change", () => {
      otherPetsField.hidden = textValue(form, "hasOtherPets") !== "true";
    });

    const reason = h("textarea", { id: "field-reason", name: "reason", rows: "4", maxlength: "2000" });
    const complete = householdComplete(h0);
    const fields = h(
      "div",
      { class: "household-fields" },
      h(
        "fieldset",
        { class: "form__group" },
        h("legend", { class: "form__legend" }, "Tu casa"),
        radios("housingType", "¿En qué tipo de vivienda vives?", HOUSING, h0.housingType),
        radios("hasOutdoorSpace", "¿Tienes jardín o terraza?", YES_NO, bool(h0.hasOutdoorSpace)),
        radios("housingTenure", "¿La vivienda es tuya o de alquiler?", TENURE, h0.housingTenure),
      ),
      h(
        "fieldset",
        { class: "form__group" },
        h("legend", { class: "form__legend" }, "Quién vive contigo"),
        numberField("householdMembers", "¿Cuántas personas vivís en casa?", h0.householdMembers, 1, 50),
        radios("hasChildren", "¿Hay niños en casa?", YES_NO, bool(h0.hasChildren)),
        otherPetsChoice,
        otherPetsField,
      ),
      h(
        "fieldset",
        { class: "form__group" },
        h("legend", { class: "form__legend" }, "Tu experiencia"),
        radios("hasPetExperience", "¿Has tenido mascotas antes?", YES_NO, bool(h0.hasPetExperience)),
        numberField("hoursAlonePerDay", `¿Cuántas horas al día pasaría ${pet.name} ${alone}?`, h0.hoursAlonePerDay, 0, 24),
      ),
    );
    // RN-117, RN-207: still required and editable, but shown as a summary when it is complete.
    const household_ = complete
      ? h(
          "details",
          { class: "household-review" },
          h("summary", { class: "household-review__toggle" }, "Revisar o cambiar"),
          fields,
        )
      : fields;

    const sendButton = submitButton("Enviar solicitud");
    sendButton.classList.remove("button--block");
    const form = h(
      "form",
      { class: "form card adoption-form" },
      h("h2", { class: "adoption-form__title" }, "Tu hogar"),
      h(
        "p",
        { class: "muted" },
        complete
          ? "Son los datos de tu perfil. Si cambias algo, se guardará también en tu perfil."
          : "Te faltan algunos datos para poder enviar la solicitud. Se guardarán también en tu perfil.",
      ),
      complete ? householdSummary(h0, pet.name, alone) : null,
      household_,
      h("h2", { class: "adoption-form__title" }, "Unas preguntas (opcionales)"),
      h(
        "div",
        { class: "field", "data-field": "answers.reason" },
        h("label", { for: "field-reason" }, `¿Por qué te gustaría adoptar a ${pet.name}?`),
        reason,
        h("p", { class: "field__error" }),
      ),
      radios("canAffordCosts", "¿Podrás hacerte cargo de sus gastos (vacunas, seguro, veterinario, comida…)?", YES_NO, null),
      h("div", { class: "form__submit-row" }, sendButton, h("a", { class: "link", href: `/mascotas/${String(petId)}` }, "Cancelar")),
    );

    onSubmit(form, async () => {
      const value = (name: string) => textValue(form, name);
      const boolOf = (name: string): boolean => value(name) === "true";
      const numberOf = (name: string): number => (value(name) === "" ? Number.NaN : Number(value(name)));
      const answers: AdoptionRequest["answers"] = {};
      if (value("reason").trim()) answers.reason = value("reason");
      if (value("canAffordCosts")) answers.canAffordCosts = boolOf("canAffordCosts");
      // Unanswered fields go out empty so the server lists them as missing (RN-117).
      const request = {
        housingType: value("housingType") || undefined,
        hasOutdoorSpace: value("hasOutdoorSpace") ? boolOf("hasOutdoorSpace") : undefined,
        housingTenure: value("housingTenure") || undefined,
        householdMembers: Number.isNaN(numberOf("householdMembers")) ? undefined : numberOf("householdMembers"),
        hasChildren: value("hasChildren") ? boolOf("hasChildren") : undefined,
        hasOtherPets: value("hasOtherPets") ? boolOf("hasOtherPets") : undefined,
        otherPetsDescription: boolOf("hasOtherPets") ? value("otherPetsDescription") || null : null,
        hasPetExperience: value("hasPetExperience") ? boolOf("hasPetExperience") : undefined,
        hoursAlonePerDay: Number.isNaN(numberOf("hoursAlonePerDay")) ? undefined : numberOf("hoursAlonePerDay"),
      } as AdoptionRequest["household"];
      try {
        await requestAdoption({ petId, household: request, answers });
      } catch (error) {
        // A household error must be visible: open the fields that hold it.
        if (household_ instanceof HTMLDetailsElement) household_.open = true;
        throw error;
      }
      mount(
        root,
        appLayout(user, navFor(user.role), [
          h("h1", { class: "display" }, "Solicitud enviada"),
          notice("success", `Has solicitado adoptar a ${pet.name}.`, "La protectora revisará tu solicitud junto a tus datos y respuestas. Te avisaremos cuando decida."),
          h(
            "div",
            { class: "form__submit-row" },
            h("a", { class: "button button--primary", href: "/visitas" }, "Ver mi solicitud"),
            h("a", { class: "link", href: `/mascotas/${String(petId)}` }, `Volver a la ficha de ${pet.name}`),
          ),
        ]),
      );
    });

    // Flow 3: the pet, the shelter and the visit that opened the door (RN-116).
    const visit = visits
      .filter((v) => v.petId === petId && v.status === "COMPLETED")
      .sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0];
    const [photo] = pet.photos;
    const header = h(
      "div",
      { class: "adoption-head" },
      photo ? h("img", { class: "adoption-head__photo", src: photo.url, alt: "" }) : null,
      h(
        "div",
        {},
        h("p", { class: "adoption-head__pet" }, `${pet.name} · `, shelterName(pet.shelter.name, pet.shelter.logoUrl)),
        visit ? h("p", { class: "muted" }, `Visitaste a ${pet.name} el ${DAY.format(new Date(visit.startsAt))}.`) : null,
      ),
    );

    body = [header, h("div", { class: "adoption-layout" }, form, whatNext(pet))];
  } catch (error) {
    body = [notice("error", error instanceof ApiError ? error.message : "No se ha podido cargar el formulario.")];
  }

  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("a", { class: "back-link", href: `/mascotas/${String(petId)}` }, "← Volver a la ficha"),
      h("h1", { class: "display" }, "Solicitar la adopción"),
      ...body,
    ]),
  );
}
