import type { BreedsResponse, Preferences } from "../../shared/api.js";
import { currentUser, type SessionUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { getPreferences, savePreferences } from "../api/preferences.js";
import { getBreeds } from "../api/pets.js";
import { ageSlider } from "../components/age-slider.js";
import { appLayout } from "../components/app-layout.js";
import { navFor } from "../components/nav.js";
import { notice } from "../components/notice.js";
import { profileHeader } from "../components/profile-tabs.js";
import { h, mount } from "../dom.js";
import { pluralEs } from "../plural.js";
import { idealPetSentence } from "../preferences-summary.js";
import { navigate } from "../router.js";

type Choice = [value: string, label: string];

const SIZES: Choice[] = [["SMALL", "Pequeño"], ["MEDIUM", "Mediano"], ["LARGE", "Grande"]];
const SEXES: Choice[] = [["MALE", "Macho"], ["FEMALE", "Hembra"]];
// T-47 (30/11/2026): "Energía", the pet's; the stored values do not change (LOW, MEDIUM, HIGH).
const ENERGY: Choice[] = [["LOW", "Tranquila"], ["MEDIUM", "Equilibrada"], ["HIGH", "Muy activa"]];

/**
 * RN-33: a question with several answers and "Me da igual". "Me da igual" is on when no
 * answer is chosen, and choosing it clears the others (RN-35). T-47: it goes last and quieter,
 * so the real answers lead.
 */
function chipGroup(name: string, choices: Choice[], selected: string[], label: string): HTMLElement {
  const any = h("input", { type: "checkbox", class: "chip__input", checked: selected.length === 0 });
  const group = h("div", { class: "chips", role: "group", "aria-label": label });

  const sync = (): void => {
    any.checked = group.querySelectorAll<HTMLInputElement>(`input[name="${name}"]:checked`).length === 0;
  };
  any.addEventListener("change", () => {
    group.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((input) => (input.checked = false));
    any.checked = true;
  });

  group.append(
    ...choices.map(([value, text]) => {
      const input = h("input", { type: "checkbox", class: "chip__input", name, value, checked: selected.includes(value) });
      input.addEventListener("change", sync);
      return h("label", { class: "chip" }, input, h("span", {}, text));
    }),
    h("label", { class: "chip chip--any" }, any, h("span", {}, "Me da igual")),
  );
  return group;
}

function question(title: string, hint: string | null, control: HTMLElement): HTMLElement {
  return h("fieldset", { class: "question" }, h("legend", {}, title), hint ? h("p", { class: "muted" }, hint) : null, control);
}

/** One of the three blocks of the tab, with a line on why it is asked (approved texts, 30/11/2026). */
function block(title: string, lead: string, ...questions: HTMLElement[]): HTMLElement {
  return h("section", { class: "card pref-block" }, h("h2", { class: "pref-block__title" }, title), h("p", { class: "pref-block__lead" }, lead), ...questions);
}

const values = (form: HTMLFormElement, name: string): string[] =>
  [...form.querySelectorAll<HTMLInputElement>(`input[name="${name}"]:checked`)].map((input) => input.value);
const ids = (form: HTMLFormElement, name: string): number[] => values(form, name).map(Number);
const months = (form: HTMLFormElement, name: string): number | null => {
  const value = form.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value ?? "";
  return value === "" ? null : Number(value);
};

function readForm(form: HTMLFormElement): Preferences {
  return {
    speciesIds: ids(form, "speciesIds"),
    breedIds: ids(form, "breedIds"),
    sizes: values(form, "sizes") as Preferences["sizes"],
    sexes: values(form, "sexes") as Preferences["sexes"],
    activityLevels: values(form, "activityLevels") as Preferences["activityLevels"],
    minAgeMonths: months(form, "minAgeMonths"),
    maxAgeMonths: months(form, "maxAgeMonths"),
    needsGoodWithChildren: form.querySelector<HTMLInputElement>('input[name="needsGoodWithChildren"]')?.checked ?? false,
    mustGetAlongWithSpeciesIds: ids(form, "mustGetAlongWithSpeciesIds"),
  };
}

function preferencesForm(catalogue: BreedsResponse, prefs: Preferences | null): HTMLFormElement {
  const current = prefs;
  const speciesChoices: Choice[] = catalogue.species.map((s) => [String(s.id), s.name]);
  const species = chipGroup("speciesIds", speciesChoices, (current?.speciesIds ?? []).map(String), "Especie");

  // Only the breeds of the chosen species: rebuilt when the species change.
  const breedSlot = h("div", {});
  let chosenBreeds = (current?.breedIds ?? []).map(String);
  const breedCount = h("span", { class: "breed-picker__count" });
  // Flow 5: breeds grouped by species ("Mestizo / Desconocida" first) and folded unless some are chosen.
  const breedDetails = h(
    "details",
    { class: "breed-picker", open: chosenBreeds.length > 0 },
    h("summary", { class: "more-filters__toggle" }, "Elegir razas concretas", breedCount),
    breedSlot,
  );
  const countBreeds = (): void => {
    breedCount.textContent = chosenBreeds.length === 0 ? "" : ` · ${String(chosenBreeds.length)} ${chosenBreeds.length === 1 ? "elegida" : "elegidas"}`;
  };
  const drawBreeds = (): void => {
    const wanted = [...species.querySelectorAll<HTMLInputElement>('input[name="speciesIds"]:checked')].map((i) => i.value);
    const visible = catalogue.species.filter((s) => wanted.length === 0 || wanted.includes(String(s.id)));
    const mestizoFirst = (list: { id: number; name: string }[]) =>
      [...list].sort((a, b) => Number(b.name.startsWith("Mestizo")) - Number(a.name.startsWith("Mestizo")));
    const choices: Choice[] = visible.flatMap((s) => s.breeds.map((b): Choice => [String(b.id), b.name]));
    chosenBreeds = chosenBreeds.filter((id) => choices.some(([value]) => value === id));
    const groups = visible.map((s) => {
      const group = chipGroup("breedIds", mestizoFirst(s.breeds).map((b): Choice => [String(b.id), b.name]), chosenBreeds, pluralEs(s.name));
      // One "Me da igual" for every group: the chips of each species are the breeds alone.
      group.querySelector("label.chip--any")?.remove();
      return h("div", { class: "breed-group" }, h("p", { class: "breed-group__title" }, pluralEs(s.name)), group);
    });
    const slot = h("div", {}, ...groups);
    slot.addEventListener("change", () => {
      chosenBreeds = [...slot.querySelectorAll<HTMLInputElement>('input[name="breedIds"]:checked')].map((i) => i.value);
      countBreeds();
    });
    breedSlot.replaceChildren(h("p", { class: "muted" }, "Solo salen las razas de las especies elegidas. Sin ninguna marcada, te enseñamos todas."), slot);
    countBreeds();
  };
  species.addEventListener("change", drawBreeds);
  drawBreeds();

  // T-47: the ideal pet, written while the adopter answers (option A, 30/11/2026).
  const sentence = h("p", { class: "pref-summary__sentence", "aria-live": "polite" });
  const update = (): void => {
    sentence.textContent = idealPetSentence(readForm(form), catalogue.species);
  };

  // RN-36: a switch, a yes-or-no question.
  const children = h(
    "label",
    { class: "switch" },
    h("input", { type: "checkbox", role: "switch", class: "switch__input", name: "needsGoodWithChildren", checked: current?.needsGoodWithChildren ?? false }),
    h("span", { class: "switch__track", "aria-hidden": "true" }),
    h("span", {}, "Solo mascotas que se lleven bien con niños"),
  );

  const result = h("div", { class: "pref-summary__result" });
  const submit = h("button", { type: "submit", class: "button button--primary" }, "Guardar preferencias");
  const form: HTMLFormElement = h(
    "form",
    { class: "preferences", novalidate: true },
    h(
      "div",
      { class: "preferences__questions" },
      block(
        "La mascota",
        "Lo que ves en cada ficha. Marca solo lo que de verdad te importe: cuanto menos marques, más mascotas verás.",
        question("¿Qué animal?", null, species),
        question("¿De qué tamaño?", null, chipGroup("sizes", SIZES, current?.sizes ?? [], "Tamaño")),
        question("¿Macho o hembra?", null, chipGroup("sexes", SEXES, current?.sexes ?? [], "Sexo")),
        question("¿Qué edad?", null, ageSlider(current?.minAgeMonths ?? null, current?.maxAgeMonths ?? null, () => update())),
        question("Razas", null, breedDetails),
      ),
      block("Su carácter", "Piensa en tu ritmo de vida: largos paseos y mucho juego, o tardes tranquilas en casa.", question("¿Cuánta energía?", null, chipGroup("activityLevels", ENERGY, current?.activityLevels ?? [], "Energía"))),
      block(
        "Convivencia",
        // RN-36, RN-37: a pet whose behaviour is unknown is left out, which can surprise.
        "Solo te enseñaremos mascotas que la protectora haya comprobado. Si no lo sabe, no aparecen.",
        question("Niños", null, children),
        question(
          "¿Con qué animales tiene que llevarse bien?",
          "Si marcas varios, con todos.",
          chipGroup(
            "mustGetAlongWithSpeciesIds",
            catalogue.species.map((s): Choice => [String(s.id), pluralEs(s.name)]),
            (current?.mustGetAlongWithSpeciesIds ?? []).map(String),
            "Convivencia con otros animales",
          ),
        ),
      ),
    ),
    h(
      "aside",
      { class: "card pref-summary", "aria-label": "Tu mascota ideal" },
      h("h2", { class: "pref-summary__title" }, "Tu mascota ideal"),
      sentence,
      // RN-38: what saving does, next to the button that does it.
      h("p", { class: "pref-summary__note" }, "Al guardar, las mascotas que dejaste para otro momento en Descubrir pueden volver a aparecer. Tus favoritas se conservan."),
      submit,
      result,
    ),
  );
  form.addEventListener("change", update);
  update();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submit.disabled = true;
    savePreferences(readForm(form))
      .then(
        () =>
          result.replaceChildren(
            notice("success", "Preferencias guardadas"),
            h("a", { class: "button button--secondary", href: "/descubrir" }, "Ver mascotas en Descubrir"),
          ),
        (error: unknown) => result.replaceChildren(notice("error", error instanceof ApiError ? error.message : "No se han podido guardar las preferencias.")),
      )
      .finally(() => (submit.disabled = false));
  });
  return form;
}

/** Only adopters: anyone else is sent away. */
async function adopterOnly(): Promise<SessionUser | null> {
  const user = await currentUser();
  if (!user) navigate("/iniciar-sesion", { replace: true });
  else if (user.role !== "ADOPTER") navigate("/inicio", { replace: true });
  return user?.role === "ADOPTER" ? user : null;
}

/** CU-08 · /perfil/preferencias: fill in or edit the questionnaire (RN-30, RN-31). */
export async function renderPreferences(root: HTMLElement): Promise<void> {
  const user = await adopterOnly();
  if (!user) return;
  document.title = "Preferencias · Mi perfil · Lagun";

  let content: Node;
  try {
    const [catalogue, { preferences }] = await Promise.all([getBreeds(), getPreferences()]);
    content = preferencesForm(catalogue, preferences);
  } catch (error) {
    content = notice("error", error instanceof ApiError ? error.message : "No se han podido cargar tus preferencias.");
  }

  mount(
    root,
    appLayout(user, navFor(user.role), [
      ...profileHeader("preferences"),
      h("p", { class: "preferences__lead" }, "Cuéntanos qué buscas y en Descubrir te enseñaremos primero las mascotas que encajan contigo. Todo es opcional: lo que no marques, no filtra."),
      content,
    ]),
  );
}
