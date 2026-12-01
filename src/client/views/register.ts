import { getProvinces, registerAdopter, registerShelter } from "../api/auth.js";
import { authPage } from "../components/auth-layout.js";
import { checked, field, onSubmit, submitButton, termsCheckbox, textValue } from "../components/form.js";
import { comboboxField } from "../components/province-combobox.js";
import { icon } from "../components/icons.js";
import { notice } from "../components/notice.js";
import { h, mount } from "../dom.js";
import { navigate } from "../router.js";
import { setPendingEmail } from "./check-email.js";

const PASSWORD_HINT = "Al menos 12 caracteres. Puedes usar una frase fácil de recordar.";
const PHONE_HINT = "9 cifras, por ejemplo 612 345 678.";

async function provinceField(): Promise<HTMLElement> {
  try {
    const { provinces } = await getProvinces();
    // 1/12/2026: a long list, so it filters as you type (the same box as in Explorar).
    return comboboxField("provinceId", "Provincia", provinces, { placeholder: "Escribe o elige" }).element;
  } catch {
    return notice("error", "No se han podido cargar las provincias.", "Recarga la página para intentarlo de nuevo.");
  }
}

const provinceId = (form: HTMLFormElement): number => Number(textValue(form, "provinceId")) || 0;

/** RN-25: the latest birth date of someone who is already of age today. */
function latestAdultBirthDate(): string {
  const today = new Date();
  const limit = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${String(limit.getFullYear())}-${pad(limit.getMonth() + 1)}-${pad(limit.getDate())}`;
}

/** Flow 1: the fields go in small named groups. */
function group(legend: string, ...children: Node[]): HTMLElement {
  return h("fieldset", { class: "form__group" }, h("legend", { class: "form__legend" }, legend), ...children);
}

const allRequired = (): HTMLElement => h("p", { class: "form__note" }, "Todos los campos son obligatorios.");

const loginAlt = (): HTMLElement =>
  h("p", { class: "auth-card__alt" }, "¿Ya tienes cuenta? ", h("a", { class: "link", href: "/iniciar-sesion" }, "Iniciar sesión"));

/** CU-01 · /registro/adoptante */
export async function renderRegisterAdopter(root: HTMLElement): Promise<void> {
  const form = h(
    "form",
    { class: "form" },
    allRequired(),
    group(
      "Tu cuenta",
      field({ name: "email", label: "Email", type: "email", autocomplete: "email" }),
      field({ name: "password", label: "Contraseña", type: "password", autocomplete: "new-password", hint: PASSWORD_HINT }),
    ),
    group(
      "Sobre ti",
      h(
        "div",
        { class: "form__row" },
        field({ name: "firstName", label: "Nombre", autocomplete: "given-name" }),
        field({ name: "lastName", label: "Apellidos", autocomplete: "family-name" }),
      ),
      h(
        "div",
        { class: "form__row" },
        field({ name: "phone", label: "Teléfono", type: "tel", autocomplete: "tel", inputmode: "tel", hint: PHONE_HINT }),
        field({
          name: "birthDate",
          label: "Fecha de nacimiento",
          type: "date",
          autocomplete: "bday",
          hint: "Tienes que ser mayor de edad.",
          max: { value: latestAdultBirthDate(), message: "Tienes que ser mayor de edad para crear una cuenta." },
        }),
      ),
    ),
    group(
      "Dónde vives",
      h("div", { class: "form__row" }, await provinceField(), field({ name: "locality", label: "Localidad", autocomplete: "address-level2" })),
    ),
    termsCheckbox(),
    submitButton("Crear cuenta", "Creando tu cuenta…"),
  );

  onSubmit(
    form,
    async () => {
      const email = textValue(form, "email");
      await registerAdopter({
        email,
        password: textValue(form, "password"),
        firstName: textValue(form, "firstName"),
        lastName: textValue(form, "lastName"),
        phone: textValue(form, "phone"),
        birthDate: textValue(form, "birthDate"),
        provinceId: provinceId(form),
        locality: textValue(form, "locality"),
        acceptTerms: checked(form, "acceptTerms"),
      });
      setPendingEmail(email, "ADOPTER");
      navigate("/revisa-tu-email");
    },
    { checkFields: true },
  );

  mount(
    root,
    authPage({
      split: true,
      title: "Crea tu cuenta para adoptar",
      documentTitle: "Crear cuenta de adoptante",
      subtitle: "Te enviaremos un email para verificarla.",
      back: { href: "/registro", label: "Cambiar tipo de cuenta" },
      content: [form, loginAlt()],
    }),
  );
}

/** Flow 1: what a shelter needs at hand before starting. */
function shelterChecklist(): HTMLElement {
  const item = (text: string): HTMLElement => h("li", {}, h("span", { class: "checklist__mark" }, icon("document", 16)), text);
  return h(
    "div",
    { class: "checklist" },
    h("p", { class: "checklist__title" }, "Antes de empezar, ten a mano:"),
    h(
      "ul",
      { class: "checklist__items" },
      item("El CIF de la protectora."),
      item("La dirección donde se harán las visitas."),
      item("Un teléfono de contacto."),
    ),
  );
}

/** CU-02 · /registro/protectora */
export async function renderRegisterShelter(root: HTMLElement): Promise<void> {
  const form = h(
    "form",
    { class: "form" },
    allRequired(),
    group(
      "La cuenta",
      field({
        name: "email",
        label: "Email de la cuenta",
        type: "email",
        autocomplete: "email",
        hint: "Lo usará todo el equipo para entrar. No es público.",
      }),
      field({ name: "password", label: "Contraseña", type: "password", autocomplete: "new-password", hint: PASSWORD_HINT }),
    ),
    group(
      "La protectora",
      field({ name: "name", label: "Nombre de la protectora", autocomplete: "organization" }),
      h(
        "div",
        { class: "form__row" },
        field({ name: "cif", label: "CIF", autocomplete: "off", hint: "Por ejemplo, G12345678." }),
        field({ name: "phone", label: "Teléfono", type: "tel", autocomplete: "tel", inputmode: "tel", hint: PHONE_HINT }),
      ),
    ),
    group(
      "Dónde estáis",
      field({ name: "address", label: "Dirección", autocomplete: "street-address", hint: "Aquí se harán las visitas." }),
      h("div", { class: "form__row" }, await provinceField(), field({ name: "locality", label: "Localidad", autocomplete: "address-level2" })),
    ),
    termsCheckbox(),
    submitButton("Crear cuenta", "Creando la cuenta…"),
  );

  onSubmit(
    form,
    async () => {
      const email = textValue(form, "email");
      await registerShelter({
        email,
        password: textValue(form, "password"),
        name: textValue(form, "name"),
        cif: textValue(form, "cif"),
        address: textValue(form, "address"),
        provinceId: provinceId(form),
        locality: textValue(form, "locality"),
        phone: textValue(form, "phone"),
        acceptTerms: checked(form, "acceptTerms"),
      });
      setPendingEmail(email, "SHELTER");
      navigate("/revisa-tu-email");
    },
    { checkFields: true },
  );

  mount(
    root,
    authPage({
      title: "Registra tu protectora",
      documentTitle: "Registrar una protectora",
      subtitle: "Una sola cuenta para todo el equipo.",
      back: { href: "/registro", label: "Cambiar tipo de cuenta" },
      // 1/12/2026 (owner): what to have at hand and what happens next go beside the form, under the logo.
      split: true,
      aside: [
        shelterChecklist(),
        notice("info", "Qué pasa después", "Comprobaremos tu CIF. Hasta entonces puedes preparar las fichas y los turnos, pero los adoptantes no los verán."),
      ],
      content: [form, loginAlt()],
    }),
  );
}
