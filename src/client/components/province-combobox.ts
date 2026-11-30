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
  /** Shows the province with this id ("" for all), without announcing a change. */
  setValue: (id: string) => void;
}

/** "Álava" and "alava" match: accents and case do not matter while typing. */
const fold = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

let counter = 0;

/**
 * 30/11 · Province filter that narrows the list as the user types (ARIA combobox with a listbox).
 * Choosing one sets the hidden input and fires a bubbling "change", so a form that reloads on
 * change needs nothing else. An empty box means "all provinces".
 */
export function provinceCombobox(name: string, provinces: ProvinceOption[], allLabel = "Todas"): ProvinceCombobox {
  const id = `province-combobox-${String(++counter)}`;
  const hidden = h("input", { type: "hidden", name, value: "" });
  const input = h("input", {
    type: "text",
    id,
    class: "combobox__input",
    role: "combobox",
    autocomplete: "off",
    spellcheck: "false",
    placeholder: allLabel,
    "aria-autocomplete": "list",
    "aria-expanded": "false",
    "aria-controls": `${id}-list`,
  });
  const list = h("ul", { class: "combobox__list", id: `${id}-list`, role: "listbox", hidden: true });
  const root = h("div", { class: "combobox" }, input, list, hidden);

  const sorted = [...provinces].sort((a, b) => a.name.localeCompare(b.name, "es"));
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
    shown = query === "" ? [null, ...sorted] : [...starts, ...contains];
    list.replaceChildren(
      ...(shown.length === 0
        ? [h("li", { class: "combobox__empty" }, "Ninguna provincia con ese nombre")]
        : shown.map((option, index) => {
            const item = h(
              "li",
              {
                id: `${id}-opt-${String(index)}`,
                class: "combobox__option",
                role: "option",
                "aria-selected": String((option ? String(option.id) : "") === hidden.value),
              },
              option ? option.name : `${allLabel} las provincias`,
            );
            // mousedown keeps the focus in the box, so blur does not undo the choice.
            item.addEventListener("mousedown", (event) => event.preventDefault());
            item.addEventListener("click", () => choose(option));
            return item;
          })),
    );
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    setActive(query === "" ? -1 : shown.length > 0 ? 0 : -1);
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
      }
    } else if (event.key === "Escape") {
      if (!list.hidden) {
        event.preventDefault();
        input.value = nameOf(hidden.value);
        close();
      }
    }
  });
  // Leaving the box: an exact name counts as chosen, an empty box means all, anything else goes back.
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

  return { root, input, setValue };
}
