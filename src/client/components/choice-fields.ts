import { h } from "../dom.js";

export type Choice = [value: string, label: string];

export const YES_NO: Choice[] = [
  ["true", "Sí"],
  ["false", "No"],
];

/** A group of radio buttons with room for its error, `value` checked. `fieldKey` matches the API error. */
export function radios(name: string, legend: string, choices: Choice[], value: string | null, fieldKey = name): HTMLElement {
  return h(
    "fieldset",
    { class: "field radio-group", "data-field": fieldKey },
    h("legend", {}, legend),
    h(
      "div",
      { class: "radio-group__options" },
      ...choices.map(([optionValue, label]) =>
        h("label", { class: "checkbox" }, h("input", { type: "radio", name, value: optionValue, checked: optionValue === value }), label),
      ),
    ),
    h("p", { class: "field__error" }),
  );
}

/**
 * A labelled number input with room for its error. T-47 (30/11/2026): a fixed quantity also gets
 * − and + on each side, so it is set with a tap; the input stays typeable and is what the form
 * reads. The buttons announce what they do and are disabled at the limits.
 */
export function numberField(name: string, label: string, value: number | null, min: number, max: number, fieldKey = name): HTMLElement {
  const input = h("input", { id: `field-${name}`, name, class: "stepper__input", type: "number", min: String(min), max: String(max), value: value === null ? undefined : String(value) });
  const less = h("button", { type: "button", class: "stepper__button", "aria-label": `Uno menos: ${label}` }, "−");
  const more = h("button", { type: "button", class: "stepper__button", "aria-label": `Uno más: ${label}` }, "+");
  const sync = (): void => {
    const current = input.value === "" ? null : Number(input.value);
    less.disabled = current !== null && current <= min;
    more.disabled = current !== null && current >= max;
  };
  const step = (delta: number): void => {
    const current = input.value === "" ? (delta > 0 ? min - 1 : min + 1) : Number(input.value);
    input.value = String(Math.min(max, Math.max(min, current + delta)));
    sync();
    // At a limit the pressed button turns disabled and would drop the focus: keep it on the number.
    if ((delta > 0 ? more : less).disabled) input.focus();
    // The form and anything listening (the profile's summary) hear it as a change of the field.
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };
  less.addEventListener("click", () => step(-1));
  more.addEventListener("click", () => step(1));
  input.addEventListener("input", sync);
  sync();
  return h(
    "div",
    { class: "field", "data-field": fieldKey },
    h("label", { for: `field-${name}` }, label),
    h("div", { class: "stepper" }, less, input, more),
    h("p", { class: "field__error" }),
  );
}

/** A boolean as the value of a Sí/No radio group. */
export const boolChoice = (value: boolean | null): string | null => (value === null ? null : String(value));

/** RN-27: the choices of the household questions. */
export const HOUSING_TYPES: Choice[] = [
  ["APARTMENT", "Piso"],
  ["HOUSE", "Casa"],
  ["OTHER", "Otro"],
];

export const HOUSING_TENURES: Choice[] = [
  ["OWNED", "En propiedad"],
  ["RENTED", "De alquiler"],
  ["RENT_TO_OWN", "De alquiler con opción a compra"],
];
