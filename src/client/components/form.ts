import { ApiError } from "../api/client.js";
import { h } from "../dom.js";
import { icon } from "./icons.js";
import { notice } from "./notice.js";

export interface FieldOptions {
  name: string;
  label: string;
  type?: string;
  autocomplete?: string;
  hint?: string;
  required?: boolean;
  value?: string;
  /** Extra element next to the label. */
  aside?: Node;
  /** Upper limit of a date field ("YYYY-MM-DD"), with the message shown when it is passed. */
  max?: { value: string; message: string };
  inputmode?: string;
}

/** The "✕" of an error is drawn apart from its text, so screen readers only read the message. */
function setError(element: Element, message: string): void {
  element.classList.add("field--invalid");
  for (const control of element.querySelectorAll("input, select, textarea")) control.setAttribute("aria-invalid", "true");
  const text = element.querySelector(".field__error");
  if (text) text.replaceChildren(h("span", { class: "field__error-mark", "aria-hidden": "true" }, "✕"), ` ${message}`);
}

function clearError(element: Element): void {
  element.classList.remove("field--invalid");
  for (const control of element.querySelectorAll("[aria-invalid]")) control.removeAttribute("aria-invalid");
  const text = element.querySelector(".field__error");
  if (text) text.textContent = "";
}

/**
 * Flow 5: a password field gets a button to show or hide what has been typed. 1/12/2026: an eye
 * (crossed out while shown) instead of the word; its name says what it does. Sending the form
 * hides the password again, so it never stays on screen after use.
 */
function revealButton(input: HTMLInputElement): HTMLButtonElement {
  // A toggle keeps one name; "pressed" says whether the password is showing (WAI-ARIA APG).
  const button = h("button", { type: "button", class: "field__reveal", "aria-pressed": "false", "aria-label": "Mostrar la contraseña" }, icon("eye", 20));
  const show = (shown: boolean): void => {
    input.type = shown ? "text" : "password";
    button.replaceChildren(icon(shown ? "eyeOff" : "eye", 20));
    button.setAttribute("aria-pressed", String(shown));
  };
  button.addEventListener("click", () => show(input.type === "password"));
  return button;
}

/** A labelled input with room for its error message (design system §8, form fields). */
export function field(options: FieldOptions): HTMLElement {
  const id = `field-${options.name}`;
  const describedBy = [options.hint ? `${id}-hint` : "", `${id}-error`].filter(Boolean).join(" ");
  const input = h("input", {
    id,
    name: options.name,
    type: options.type ?? "text",
    autocomplete: options.autocomplete,
    inputmode: options.inputmode,
    required: options.required ?? true,
    value: options.value,
    max: options.max?.value,
    "data-max-message": options.max?.message,
    "aria-describedby": describedBy,
  });
  const control = options.type === "password" ? h("div", { class: "field__password" }, input, revealButton(input)) : input;
  return h(
    "div",
    { class: "field", "data-field": options.name },
    h("div", { class: "field__label-row" }, h("label", { for: id }, options.label), options.aside ?? null),
    control,
    options.hint ? h("p", { class: "field__hint", id: `${id}-hint` }, options.hint) : null,
    h("p", { class: "field__error", id: `${id}-error` }),
  );
}

/** A labelled select. */
export function selectField(name: string, label: string, choices: { value: string; label: string }[], autocomplete?: string): HTMLElement {
  const id = `field-${name}`;
  return h(
    "div",
    { class: "field", "data-field": name },
    h("div", { class: "field__label-row" }, h("label", { for: id }, label)),
    h(
      "select",
      { id, name, required: true, autocomplete, "aria-describedby": `${id}-error` },
      // 1/12/2026: the prompt shows in the closed box but is not an answer, so the open list leaves it out.
      ...(choices.some((choice) => choice.value === "") ? [] : [h("option", { value: "", hidden: true }, "Elige una opción")]),
      ...choices.map((choice) => h("option", { value: choice.value, hidden: choice.value === "" }, choice.label)),
    ),
    h("p", { class: "field__error", id: `${id}-error` }),
  );
}

/** The required checkbox to accept the terms of use and the privacy policy (RN-186). */
export function termsCheckbox(): HTMLElement {
  return h(
    "div",
    { class: "field field--checkbox", "data-field": "acceptTerms" },
    h(
      "label",
      { class: "checkbox" },
      h("input", { type: "checkbox", name: "acceptTerms", required: true, "aria-describedby": "field-acceptTerms-error" }),
      h("span", {}, "He leído y acepto los términos de uso y la política de privacidad."),
    ),
    h("p", { class: "field__error", id: "field-acceptTerms-error" }),
  );
}

/** The send button. While the form is being sent it says `busyLabel` ("Entrando…", "Enviando…"). */
export function submitButton(label: string, busyLabel = "Enviando…"): HTMLButtonElement {
  return h("button", { type: "submit", class: "button button--primary button--block", "data-busy-label": busyLabel }, label);
}

/** Text value of a form field, or "" when missing. */
export function textValue(form: HTMLFormElement, name: string): string {
  const value = new FormData(form).get(name);
  return typeof value === "string" ? value : "";
}

/** Whether a checkbox of the form is ticked. */
export function checked(form: HTMLFormElement, name: string): boolean {
  return new FormData(form).has(name);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The problem of one control as the browser can tell it, before asking the server; null when it looks fine. */
function problemOf(control: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): string | null {
  if (control instanceof HTMLInputElement && control.type === "radio") return null;
  if (control instanceof HTMLInputElement && control.type === "checkbox") {
    if (control.required && !control.checked) return control.name === "acceptTerms" ? "Tienes que aceptar los términos para crear la cuenta." : "Marca esta casilla para seguir.";
    return null;
  }
  const value = control.value.trim();
  if (control.required && value === "") return control instanceof HTMLSelectElement ? "Elige una opción." : "Rellena este campo.";
  if (value === "" || !(control instanceof HTMLInputElement)) return null;
  if (control.type === "email" && !EMAIL.test(value)) return "Escribe un email válido, por ejemplo nombre@ejemplo.es.";
  if (control.type === "date" && control.max && value > control.max) return control.dataset.maxMessage ?? "Revisa esta fecha.";
  return null;
}

/** Checks one field and shows or clears its message. Returns whether it is valid. */
function checkField(element: Element): boolean {
  const control = element.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea");
  if (!control) return true;
  const problem = problemOf(control);
  if (problem) setError(element, problem);
  else clearError(element);
  return !problem;
}

function clearErrors(form: HTMLFormElement): void {
  form.querySelector(".form-error")?.remove();
  for (const element of form.querySelectorAll(".field")) clearError(element);
}

/** Shows the error of an API call: next to each invalid field, and as a message at the top of the form. */
function showError(form: HTMLFormElement, error: unknown): void {
  const apiError = error instanceof ApiError ? error : new ApiError(0, "Ha ocurrido un error inesperado.");
  for (const [name, message] of Object.entries(apiError.fields)) {
    const element = form.querySelector(`[data-field="${CSS.escape(name)}"]`);
    if (element) setError(element, message);
  }
  const alert = notice("error", apiError.message);
  alert.classList.add("form-error");
  form.prepend(alert);
}

/**
 * Sends the form with `action` on submit: checks the fields first (also one by one, when leaving
 * each), clears the previous errors, shows the button busy while waiting, and shows the API errors.
 */
export function onSubmit(form: HTMLFormElement, action: () => Promise<void>, options: { checkFields?: boolean } = {}): void {
  form.noValidate = true; // Our own messages, in Spanish and next to each field; the server checks everything again.
  // Pulido T-47, flow 1: each field is checked when leaving it, once something has been typed.
  // Opt-in, because other forms still have optional fields that field() marks as required.
  if (options.checkFields) form.addEventListener("focusout", (event) => {
    const control = event.target;
    // Buttons inside a field (such as "Mostrar") are not answers.
    if (control instanceof HTMLButtonElement) return;
    const element = control instanceof Element ? control.closest(".field") : null;
    if (!element) return;
    const invalid = element.classList.contains("field--invalid");
    // A checkbox (the terms) is only rechecked once it is in error: leaving it is not an answer.
    const isCheckbox = control instanceof HTMLInputElement && (control.type === "checkbox" || control.type === "radio");
    const touched = isCheckbox ? false : control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement ? control.value !== "" : true;
    if (touched || invalid) checkField(element);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    // 1/12/2026: a password shown while typing is hidden again as soon as the form is sent.
    for (const reveal of form.querySelectorAll<HTMLButtonElement>(".field__reveal[aria-pressed='true']")) reveal.click();
    const button = form.querySelector<HTMLButtonElement>("button[type=submit]");
    clearErrors(form);
    const invalid = options.checkFields ? [...form.querySelectorAll(".field")].filter((element) => !checkField(element)) : [];
    if (invalid.length > 0) {
      invalid[0]?.querySelector<HTMLElement>("input, select, textarea")?.focus();
      return;
    }
    // The original content (it may carry an icon) comes back when the answer arrives.
    const content = button ? [...button.childNodes] : [];
    if (button) {
      button.disabled = true;
      if (button.dataset.busyLabel) button.textContent = button.dataset.busyLabel;
    }
    action()
      .catch((error: unknown) => {
        showError(form, error);
      })
      .finally(() => {
        if (button) {
          button.disabled = false;
          if (button.isConnected) button.replaceChildren(...content);
        }
      });
  });
}
