import { credentialsSection } from "../components/account-credentials.js";
import { deleteAccountSection } from "../components/delete-account.js";
import type { AdopterProfile, AdopterProfileUpdate, Household, ShelterProfile } from "../../shared/api.js";
import { currentUser, getProvinces, type SessionUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { deleteShelterLogo, getAdopterProfile, getShelterProfile, saveAdopterProfile, saveShelterProfile, uploadShelterLogo } from "../api/profile.js";
import { appLayout } from "../components/app-layout.js";
import { boolChoice, HOUSING_TENURES, HOUSING_TYPES, numberField, radios, YES_NO } from "../components/choice-fields.js";
import { field, onSubmit, submitButton, textValue } from "../components/form.js";
import { comboboxField, type ProvinceCombobox } from "../components/province-combobox.js";
import { icon } from "../components/icons.js";
import { navFor } from "../components/nav.js";
import { notice } from "../components/notice.js";
import { rememberProfileLogo, rememberProfileName } from "../components/profile-card.js";
import { shelterAvatar } from "../components/shelter-avatar.js";
import { householdSentence } from "../household-summary.js";
import { profileHeader } from "../components/profile-tabs.js";
import { h, mount } from "../dom.js";
import { navigate } from "../router.js";

/** 1/12/2026: a long list, so it filters as you type (the same box as in Explorar). */
async function provinceSelect(value: number): Promise<ProvinceCombobox & { element: HTMLElement }> {
  const { provinces } = await getProvinces();
  const box = comboboxField("provinceId", "Provincia", provinces, { placeholder: "Escribe o elige" });
  box.setValue(String(value));
  return box;
}

function textArea(name: string, label: string, value: string | null, maxLength: number): HTMLElement {
  const area = h("textarea", { id: `field-${name}`, name, rows: "4", maxlength: String(maxLength), "aria-describedby": `field-${name}-error` });
  area.value = value ?? "";
  return h("div", { class: "field", "data-field": name }, h("label", { for: `field-${name}` }, label), area, h("p", { class: "field__error", id: `field-${name}-error` }));
}

/** Flow 5: the save button with its natural width, and "saved" next to it, announced. */
function saveRow(): { row: HTMLElement; result: HTMLElement } {
  const button = submitButton("Guardar cambios", "Guardando…");
  button.classList.remove("button--block");
  const result = h("span", { class: "form__result", "aria-live": "polite" });
  return { row: h("div", { class: "form__submit-row" }, button, result), result };
}

function showSaved(result: HTMLElement, text: string): void {
  result.replaceChildren(icon("check", 16), text);
}

/** RN-117: how many household answers are missing for an adoption request. */
function missingHousehold(x: Household): number {
  return [x.housingType, x.hasOutdoorSpace, x.housingTenure, x.householdMembers, x.hasChildren, x.hasOtherPets, x.hasPetExperience, x.hoursAlonePerDay].filter(
    (value) => value === null || value === undefined,
  ).length;
}

function householdState(x: Household): HTMLElement {
  const missing = missingHousehold(x);
  return missing === 0
    ? h("p", { class: "badge badge--success badge--icon household-state" }, icon("check", 14), "Hogar completo")
    : h(
        "p",
        { class: "badge badge--warning badge--icon household-state" },
        icon("alert", 14),
        missing === 1 ? "Te falta 1 dato para poder solicitar una adopción" : `Te faltan ${String(missing)} datos para poder solicitar una adopción`,
      );
}

/** 1/12/2026: two short questions of the same block on one line, so the form scrolls less. */
const pair = (...children: Node[]): HTMLElement => h("div", { class: "form__row form__row--pair" }, ...children);

const group = (legend: string, ...children: Node[]): HTMLElement =>
  h("fieldset", { class: "form__group" }, h("legend", { class: "form__legend" }, legend), ...children);

const nullableBool = (value: string): boolean | null => (value === "" ? null : value === "true");
const nullableNumber = (value: string): number | null => (value.trim() === "" ? null : Number(value));

/** The household as the form holds it now (also what is saved). */
function readHousehold(form: HTMLFormElement): Household {
  const value = (name: string) => textValue(form, name);
  const housingType = value("housingType");
  const housingTenure = value("housingTenure");
  return {
    housingType: housingType === "APARTMENT" || housingType === "HOUSE" || housingType === "OTHER" ? housingType : null,
    hasOutdoorSpace: nullableBool(value("hasOutdoorSpace")),
    housingTenure: housingTenure === "OWNED" || housingTenure === "RENTED" || housingTenure === "RENT_TO_OWN" ? housingTenure : null,
    householdMembers: nullableNumber(value("householdMembers")),
    hasChildren: nullableBool(value("hasChildren")),
    hasOtherPets: nullableBool(value("hasOtherPets")),
    otherPetsDescription: value("hasOtherPets") === "true" ? value("otherPetsDescription") || null : null,
    hasPetExperience: nullableBool(value("hasPetExperience")),
    hoursAlonePerDay: nullableNumber(value("hoursAlonePerDay")),
  };
}

/** CU-06, RN-25, RN-27 · the adopter's personal data and household data (optional here). */
async function adopterForm(user: SessionUser, profile: AdopterProfile): Promise<Node[]> {
  const hh: Household = profile.household;
  const otherPets = textArea("otherPetsDescription", "Cuéntanos cuáles (opcional)", hh.otherPetsDescription, 500);
  otherPets.dataset["field"] = "household.otherPetsDescription";
  // Flow 5: "Cuéntanos cuáles" only after "Sí".
  otherPets.hidden = hh.hasOtherPets !== true;
  const key = (name: string) => `household.${name}`;
  const short = (element: HTMLElement): HTMLElement => {
    element.classList.add("field--short");
    return element;
  };
  const otherPetsChoice = radios("hasOtherPets", "¿Hay otras mascotas en casa?", YES_NO, boolChoice(hh.hasOtherPets), key("hasOtherPets"));
  const state = h("div", {}, householdState(hh));
  const { row, result } = saveRow();

  // T-47 (option A, 30/11/2026): what shelters see, written while the adopter answers.
  const initial = h("span", { class: "profile-preview__avatar", "aria-hidden": "true" });
  const who = h("strong", {});
  const where = h("span", { class: "muted" });
  const sentence = h("p", { class: "profile-preview__sentence", "aria-live": "polite" });
  const aside = h(
    "aside",
    { class: "card profile-preview", "aria-label": "Así te ven las protectoras" },
    h("h2", { class: "profile-preview__title" }, "Así te ven las protectoras"),
    h("div", { class: "profile-preview__who" }, initial, h("span", { class: "profile-preview__name" }, who, where)),
    sentence,
    state,
    h("p", { class: "profile-preview__note" }, "Solo lo ven las protectoras a las que envías una solicitud."),
    row,
  );

  const form = h(
    "form",
    { class: "form profile-layout" },
    h(
      "div",
      { class: "form card profile-form" },
    h("h2", { class: "profile-form__title" }, "Datos personales"),
    h("p", { class: "muted" }, `Email de acceso: ${profile.email}`),
    h("p", { class: "form__note" }, "Todos los datos personales son obligatorios."),
    h(
      "div",
      { class: "form__row" },
      field({ name: "firstName", label: "Nombre", autocomplete: "given-name", value: profile.firstName }),
      field({ name: "lastName", label: "Apellidos", autocomplete: "family-name", value: profile.lastName }),
    ),
    h(
      "div",
      { class: "form__row" },
      field({ name: "phone", label: "Teléfono", type: "tel", autocomplete: "tel", value: profile.phone }),
      field({ name: "birthDate", label: "Fecha de nacimiento", type: "date", autocomplete: "bday", value: profile.birthDate }),
    ),
    h("div", { class: "form__row" }, (await provinceSelect(profile.provinceId)).element, field({ name: "locality", label: "Localidad", value: profile.locality })),
    h("h2", { class: "profile-form__title profile-form__title--gap" }, "Mi hogar"),
    // Flow 5 (RN-29, RN-207): what the household data is for, and who sees it.
    h("p", { class: "muted" }, "Solo los verán las protectoras a las que envíes una solicitud (de visita o de adopción). Los usaremos para rellenar tu solicitud."),
    group(
      "Tu casa",
      pair(
        radios("housingType", "¿En qué tipo de vivienda vives?", HOUSING_TYPES, hh.housingType, key("housingType")),
        radios("hasOutdoorSpace", "¿Tienes jardín o terraza?", YES_NO, boolChoice(hh.hasOutdoorSpace), key("hasOutdoorSpace")),
      ),
      radios("housingTenure", "¿La vivienda es tuya o de alquiler?", HOUSING_TENURES, hh.housingTenure, key("housingTenure")),
    ),
    group(
      "Quién vive contigo",
      pair(
        short(numberField("householdMembers", "¿Cuántas personas vivís en casa?", hh.householdMembers, 1, 50, key("householdMembers"))),
        radios("hasChildren", "¿Hay niños en casa?", YES_NO, boolChoice(hh.hasChildren), key("hasChildren")),
      ),
      otherPetsChoice,
      otherPets,
    ),
    group(
      "Tu experiencia",
      pair(
        radios("hasPetExperience", "¿Has tenido mascotas antes?", YES_NO, boolChoice(hh.hasPetExperience), key("hasPetExperience")),
        short(numberField("hoursAlonePerDay", "¿Cuántas horas al día pasaría sola la mascota?", hh.hoursAlonePerDay, 0, 24, key("hoursAlonePerDay"))),
      ),
    ),
    ),
    aside,
  );
  otherPetsChoice.addEventListener("change", () => {
    otherPets.hidden = textValue(form, "hasOtherPets") !== "true";
  });
  const drawPreview = (): void => {
    const first = textValue(form, "firstName");
    initial.textContent = first.charAt(0).toUpperCase() || "·";
    who.textContent = `${first} ${textValue(form, "lastName")}`.trim();
    where.textContent = textValue(form, "locality");
    // aria-live: only touch the text when it changes, or screen readers re-read it on every key.
    const next = householdSentence(readHousehold(form)) ?? "Cuando contestes las preguntas de tu hogar, aquí verás cómo te presentas a las protectoras.";
    if (sentence.textContent !== next) sentence.textContent = next;
  };
  form.addEventListener("input", drawPreview);
  form.addEventListener("change", drawPreview);
  drawPreview();

  onSubmit(form, async () => {
    const value = (name: string) => textValue(form, name);
    const body: AdopterProfileUpdate = {
      firstName: value("firstName"),
      lastName: value("lastName"),
      phone: value("phone"),
      birthDate: value("birthDate"),
      provinceId: Number(value("provinceId")) || 0,
      locality: value("locality"),
      household: readHousehold(form),
    };
    const { profile: saved } = await saveAdopterProfile(body);
    rememberProfileName(user.id, saved.firstName);
    state.replaceChildren(householdState(saved.household));
    showSaved(result, "Tus datos se han guardado.");
  });

  return [form];
}

/**
 * CU-06, RN-52 · the shelter's logo: upload a new one or remove it. T-47 (30/11/2026): the logo
 * large and two buttons; the file input is visually hidden behind "Cambiar el logo" (its label).
 * `onChange` tells the preview the new logo.
 */
function logoSection(initial: ShelterProfile, onChange: (profile: ShelterProfile) => void): HTMLElement {
  const section = h("div", { class: "logo-picker" });
  const render = (profile: ShelterProfile, message: HTMLElement | null = null): void => {
    const input = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp", id: "field-logo", class: "logo-picker__input" });
    const remove = h("button", { type: "button", class: "button button--secondary button--small" }, "Quitar el logo");
    const run = (action: () => Promise<{ profile: ShelterProfile }>, done: string): void => {
      input.disabled = true;
      remove.disabled = true;
      action()
        .then((res) => {
          render(res.profile, notice("success", done));
          onChange(res.profile);
        })
        .catch((error: unknown) => {
          render(profile, notice("error", error instanceof ApiError ? error.message : "No se ha podido cambiar el logo."));
        });
    };
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (file) run(() => uploadShelterLogo(file), "El logo se ha actualizado.");
    });
    remove.addEventListener("click", () => {
      run(deleteShelterLogo, "Se ha quitado el logo.");
    });
    section.replaceChildren(
      shelterAvatar(profile.name, profile.logoUrl, "large"),
      h(
        "div",
        { class: "logo-picker__side" },
        h("p", { class: "logo-picker__title" }, "Logo"),
        h("p", { class: "muted" }, profile.logoUrl ? "JPEG, PNG o WebP." : "Todavía no has subido un logo. JPEG, PNG o WebP."),
        h(
          "div",
          { class: "logo-picker__actions" },
          input,
          h("label", { for: "field-logo", class: "button button--secondary button--small" }, profile.logoUrl ? "Cambiar el logo" : "Subir un logo"),
          profile.logoUrl ? remove : null,
        ),
        message,
      ),
    );
  };
  render(initial);
  return section;
}

/**
 * CU-06 · the shelter's public data. The name and the CIF are shown but not edited. T-47 (option A,
 * 30/11/2026): three blocks on the left and, on the right, its card as adopters see it, written
 * while the shelter types, with the one save button.
 */
async function shelterForm(profile: ShelterProfile): Promise<Node[]> {
  const shelterSave = saveRow();
  const province = await provinceSelect(profile.provinceId);
  let logoUrl = profile.logoUrl;
  const previewAvatar = h("span", {});
  const previewWhere = h("span", { class: "muted" });
  const previewText = h("p", { class: "profile-preview__text" });
  const aside = h(
    "aside",
    { class: "card profile-preview", "aria-label": "Así te ven los adoptantes" },
    h("h2", { class: "profile-preview__title" }, "Así te ven los adoptantes"),
    h("div", { class: "profile-preview__who" }, previewAvatar, h("span", { class: "profile-preview__name" }, h("strong", {}, profile.name), previewWhere)),
    previewText,
    h("p", { class: "profile-preview__note" }, "Así aparece tu protectora en el listado y en su página."),
    shelterSave.row,
  );
  const block = (title: string, ...children: Node[]): HTMLElement => h("section", { class: "profile-block" }, h("h2", { class: "profile-form__title" }, title), ...children);
  const form = h(
    "form",
    { class: "form profile-layout" },
    h(
      "div",
      { class: "form card profile-form" },
      block(
        "Identidad",
        h("p", { class: "muted" }, `${profile.name} · CIF ${profile.cif} · Email de acceso: ${profile.email}`),
        logoSection(profile, (saved) => {
          logoUrl = saved.logoUrl;
          rememberProfileLogo(logoUrl);
          drawPreview();
        }),
        textArea("description", "Descripción (opcional)", profile.description, 2000),
      ),
      block(
        "Dónde estáis",
        field({ name: "address", label: "Dirección", autocomplete: "street-address", value: profile.address }),
        h("div", { class: "form__row" }, province.element, field({ name: "locality", label: "Localidad", value: profile.locality })),
        textArea("openingHours", "Horario (opcional)", profile.openingHours, 300),
      ),
      block(
        "Contacto",
        h(
          "div",
          { class: "form__row" },
          field({ name: "phone", label: "Teléfono", type: "tel", autocomplete: "tel", value: profile.phone }),
          field({ name: "contactEmail", label: "Email de contacto (opcional)", type: "email", required: false, value: profile.contactEmail ?? "" }),
        ),
        field({ name: "website", label: "Web (opcional)", type: "url", required: false, hint: "Por ejemplo, https://miprotectora.org", value: profile.website ?? "" }),
      ),
    ),
    aside,
  );
  function drawPreview(): void {
    const provinceName = province.selectedName();
    const locality = textValue(form, "locality");
    previewAvatar.replaceChildren(shelterAvatar(profile.name, logoUrl, "medium"));
    previewWhere.textContent = locality ? `${locality} (${provinceName})` : provinceName;
    previewText.textContent = textValue(form, "description") || "Añade una descripción para que los adoptantes sepan quiénes sois.";
  }
  form.addEventListener("input", drawPreview);
  form.addEventListener("change", drawPreview);
  drawPreview();

  onSubmit(form, async () => {
    const value = (name: string) => textValue(form, name);
    await saveShelterProfile({
      description: value("description") || null,
      address: value("address"),
      provinceId: Number(value("provinceId")) || 0,
      locality: value("locality"),
      phone: value("phone"),
      contactEmail: value("contactEmail") || null,
      website: value("website") || null,
      openingHours: value("openingHours") || null,
    });
    showSaved(shelterSave.result, "Los datos de la protectora se han guardado.");
  });

  return [form];
}

/** CU-06 · /perfil: the adopter's or the shelter's own profile. */
export async function renderProfile(root: HTMLElement): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  if (user.role === "ADMIN") {
    navigate("/inicio", { replace: true });
    return;
  }

  // T-47: the adopter's profile is in tabs; "Cuenta" holds the password, the email and deleting the account.
  const accountTab = window.location.pathname === "/perfil/cuenta";
  if (user.role === "ADOPTER") {
    document.title = `${accountTab ? "Cuenta" : "Mis datos"} · Mi perfil · Lagun`;
    let content: Node[];
    if (accountTab) content = [credentialsSection(user.email), deleteAccountSection(user.role)];
    else {
      try {
        content = await adopterForm(user, (await getAdopterProfile()).profile);
      } catch (error) {
        content = [notice("error", error instanceof ApiError ? error.message : "No se ha podido cargar tu perfil.")];
      }
    }
    mount(root, appLayout(user, navFor(user.role), [...profileHeader(accountTab ? "account" : "data"), ...content]));
    return;
  }

  // 30/11/2026: the shelter's profile in two tabs as well, "Datos de la protectora" and "Cuenta".
  document.title = `${accountTab ? "Cuenta" : "Datos de la protectora"} · Mi perfil · Lagun`;
  let body: Node[];
  if (accountTab) body = [credentialsSection(user.email), deleteAccountSection(user.role)];
  else {
    try {
      body = await shelterForm((await getShelterProfile()).profile);
    } catch (error) {
      body = [notice("error", error instanceof ApiError ? error.message : "No se ha podido cargar tu perfil.")];
    }
  }
  mount(root, appLayout(user, navFor(user.role), [...profileHeader(accountTab ? "account" : "data", true), ...body]));
}
