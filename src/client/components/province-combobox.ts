import { stepActive } from "../combobox-step.js";
import { h } from "../dom.js";

export interface ProvinceOption {
  id: number;
  name: string;
}

export interface ProvinceCombobox {
  /** The visible text box plus its list; the chosen id travels in a hidden input named `name`. */
  root: HTMLElement;
  /** The text box, to tie a visible <label for> to it. */
  input: HTMLInputElement;
  /** Shows the option with this id ("" for none), without announcing a change. */
  setValue: (id: string) => void;
  /** Replaces the options (the breeds of another species); keeps the chosen one if it is still there. */
  setOptions: (options: ProvinceOption[]) => void;
  /** The name of the chosen option, or "". */
  selectedName: () => string;
}

export interface ComboboxConfig {
  /** With it, the first row means "all" (a filter): "Todas" → "Todas las provincias". */
  allLabel?: string;
  /** Text of the "all" row. */
  allText?: string;
  /** Shown in the empty box. */
  placeholder?: string;
  /** Shown when nothing matches what was typed. */
  emptyText?: string;
  /** Alphabetical order (default); false keeps the given order ("Mestizo" first). */
  sort?: boolean;
  /** The id of the text box (a form field's `field-<name>`). */
  id?: string;
  required?: boolean;
  describedBy?: string;
}

/** "Álava" and "alava" match: accents and case do not matter while typing. */
const fold = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

let counter = 0;

/**
 * 30/11 · A list that narrows as the user types (ARIA combobox with a listbox). Choosing one sets
 * the hidden input and fires a bubbling "change", so a form that reloads on change needs nothing
 * else. 1/12/2026: shared by the filters (with an "all" row) and the forms' long lists (province,
 * breed), so every long list in the app opens, looks and answers the keyboard the same way.
 */
export function optionCombobox(name: string, options: ProvinceOption[], config: ComboboxConfig = {}): ProvinceCombobox {
  const id = config.id ?? `option-combobox-${String(++counter)}`;
  const hidden = h("input", { type: "hidden", name, value: "" });
  const input = h("input", {
    type: "text",
    id,
    class: "combobox__input",
    role: "combobox",
    autocomplete: "off",
    spellcheck: "false",
    placeholder: config.placeholder ?? config.allLabel,
    required: config.required,
    "aria-autocomplete": "list",
    "aria-expanded": "false",
    "aria-controls": `${id}-list`,
    "aria-describedby": config.describedBy,
  });
  const list = h("ul", { class: "combobox__list", id: `${id}-list`, role: "listbox", hidden: true });
  const root = h("div", { class: "combobox" }, input, list, hidden);
  const withAll = config.allLabel !== undefined;

  let sorted: ProvinceOption[] = [];
  let shown: (ProvinceOption | null)[] = [];
  let active = -1;

  const nameOf = (value: string): string => sorted.find((p) => String(p.id) === value)?.name ?? "";

  const setActive = (index: number): void => {
    active = index;
    list.querySelectorAll<HTMLElement>("[role=option]").forEach((option, i) => {
      option.classList.toggle("combobox__option--active", i === index);
      if (i === index) option.scrollIntoView({ block: "nearest" });
    });
    if (index >= 0) input.setAttribute("aria-activedescendant", `${id}-opt-${String(index)}`);
    else input.removeAttribute("aria-activedescendant");
  };

  const close = (): void => {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    setActive(-1);
  };

  const choose = (option: ProvinceOption | null): void => {
    const value = option ? String(option.id) : "";
    input.value = option ? option.name : "";
    close();
    if (hidden.value === value) return;
    hidden.value = value;
    hidden.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const open = (): void => {
    const query = fold(input.value.trim());
    // Names that start with the text come first, then those that contain it ("rid" → Madrid).
    const starts = sorted.filter((p) => fold(p.name).startsWith(query));
    const contains = sorted.filter((p) => !fold(p.name).startsWith(query) && fold(p.name).includes(query));
    shown = query === "" ? (withAll ? [null, ...sorted] : [...sorted]) : [...starts, ...contains];
    list.replaceChildren(
      ...(shown.length === 0
        ? [h("li", { class: "combobox__empty" }, config.emptyText ?? "Ninguna provincia con ese nombre")]
        : shown.map((option, index) => {
            const item = h(
              "li",
              {
                id: `${id}-opt-${String(index)}`,
                class: `combobox__option${option ? "" : " combobox__option--all"}`,
                role: "option",
                "aria-selected": String((option ? String(option.id) : "") === hidden.value),
              },
              option ? option.name : (config.allText ?? `${config.allLabel ?? ""} las provincias`),
            );
            // mousedown keeps the focus in the box, so blur does not undo the choice.
            item.addEventListener("mousedown", (event) => event.preventDefault());
            item.addEventListener("click", () => choose(option));
            return item;
          })),
    );
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    // Opening on the chosen one shows where it is, as a select does.
    const chosen = shown.findIndex((option) => (option ? String(option.id) : "") === hidden.value && hidden.value !== "");
    setActive(query === "" ? chosen : shown.length > 0 ? 0 : -1);
  };

  input.addEventListener("input", open);
  input.addEventListener("focus", () => input.select());
  input.addEventListener("click", () => {
    if (list.hidden) open();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (list.hidden) open();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive(stepActive(active, step, shown.length));
    } else if (event.key === "Enter") {
      if (!list.hidden && active >= 0) {
        event.preventDefault();
        choose(shown[active] ?? null);
      } else if (input.value.trim() === "" && hidden.value !== "") {
        // An emptied box and Enter clears the choice ("all" in a filter), as leaving the box does.
        event.preventDefault();
        choose(null);
      } else if (fold(input.value.trim()) !== fold(nameOf(hidden.value))) {
        // Review of 1/12/2026: Enter on a text that names nothing does not send the form; the box goes back.
        event.preventDefault();
        input.value = nameOf(hidden.value);
        close();
      }
    } else if (event.key === "Escape") {
      if (!list.hidden) {
        event.preventDefault();
        input.value = nameOf(hidden.value);
        close();
      }
    }
  });
  // Leaving the box: an exact name counts as chosen, an empty box means none, anything else goes back.
  input.addEventListener("blur", () => {
    const text = fold(input.value.trim());
    if (text === "") choose(null);
    else {
      const exact = sorted.find((p) => fold(p.name) === text);
      if (exact) choose(exact);
      else {
        input.value = nameOf(hidden.value);
        close();
      }
    }
  });

  const setValue = (value: string): void => {
    hidden.value = sorted.some((p) => String(p.id) === value) ? value : "";
    input.value = nameOf(hidden.value);
  };

  const setOptions = (next: ProvinceOption[]): void => {
    sorted = config.sort === false ? [...next] : [...next].sort((a, b) => a.name.localeCompare(b.name, "es"));
    setValue(hidden.value);
    if (!list.hidden) open();
  };
  setOptions(options);

  return { root, input, setValue, setOptions, selectedName: () => nameOf(hidden.value) };
}

/** T-63 · the province filter of Explorar: an empty box means all provinces. */
export function provinceCombobox(name: string, provinces: ProvinceOption[], allLabel = "Todas"): ProvinceCombobox {
  return optionCombobox(name, provinces, { allLabel });
}

/**
 * 1/12/2026 · a long list inside a form (province, breed): label above, the box styled as a field,
 * an error line below. The form's checks read the text box, so "required" works as in any field.
 */
export function comboboxField(
  name: string,
  label: string,
  options: ProvinceOption[],
  config: Omit<ComboboxConfig, "id" | "describedBy" | "allLabel" | "allText"> = {},
): ProvinceCombobox & { element: HTMLElement } {
  const id = `field-${name}`;
  const box = optionCombobox(name, options, { required: true, ...config, id, describedBy: `${id}-error` });
  box.root.classList.add("combobox--field");
  const element = h(
    "div",
    { class: "field", "data-field": name },
    h("div", { class: "field__label-row" }, h("label", { for: id }, label)),
    box.root,
    h("p", { class: "field__error", id: `${id}-error` }),
  );
  return { ...box, element };
}
