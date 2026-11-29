import type { BreedsResponse } from "../../shared/api.js";
import { createBreed, createSpecies, getCatalogueUsage, renameBreed, renameSpecies } from "../api/admin.js";
import { currentUser } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { getBreeds } from "../api/pets.js";
import { appLayout } from "../components/app-layout.js";
import { confirmDialog } from "../components/dialog.js";
import { onSubmit, textValue } from "../components/form.js";
import { navFor } from "../components/nav.js";
import { notice } from "../components/notice.js";
import { h, mount } from "../dom.js";
import { navigate } from "../router.js";

type Species = BreedsResponse["species"][number];
/** T-59: pet records that use each species and each breed, by id. */
interface Usage {
  species: Map<number, number>;
  breeds: Map<number, number>;
}

/**
 * A one-field form (name) that sends `save` and reloads; the API errors show inside it.
 * `confirmFirst`, if given, can stop the change before it is sent.
 */
function nameForm(
  label: string,
  value: string,
  buttonLabel: string,
  save: (name: string) => Promise<unknown>,
  done: () => void,
  confirmFirst?: (name: string) => Promise<boolean>,
): HTMLFormElement {
  const input = h("input", { name: "name", value, maxlength: "100", "aria-label": label, placeholder: label });
  const form = h(
    "form",
    { class: "form catalogue-form" },
    h("div", { class: "field", "data-field": "name" }, input, h("p", { class: "field__error" })),
    h("button", { type: "submit", class: "button button--secondary button--small" }, buttonLabel),
  );
  onSubmit(form, async () => {
    const name = textValue(form, "name");
    if (confirmFirst && !(await confirmFirst(name))) return;
    await save(name);
    done();
  });
  return form;
}

/**
 * An item with its name and an "Editar" button that turns into the rename form. Renaming asks
 * first in a dialog, saying how many records use it (T-59, T-47).
 */
function editableName(name: string, pets: number, save: (name: string) => Promise<unknown>, done: () => void): HTMLElement {
  const item = h("div", { class: "catalogue-item" });
  const edit = h("button", { type: "button", class: "button button--secondary button--small" }, "Editar");
  const records = pets === 0 ? "Ninguna ficha la usa todavía." : pets === 1 ? "Cambiará en la ficha que la usa." : `Cambiará en las ${String(pets)} fichas que la usan.`;
  const confirmRename = (next: string): Promise<boolean> =>
    next === name
      ? Promise.resolve(true)
      : confirmDialog({ title: `¿Renombrar «${name}»?`, body: `«${name}» pasará a llamarse «${next}». ${records}`, confirmLabel: "Renombrar", tone: "default" });
  edit.addEventListener("click", () => {
    item.replaceChildren(nameForm("Nombre", name, "Guardar", save, done, confirmRename));
  });
  item.append(h("span", {}, name), edit);
  return item;
}

function speciesCard(species: Species, usage: Usage, reload: () => void): HTMLElement {
  return h(
    "article",
    { class: "card shelter-card" },
    editableName(species.name, usage.species.get(species.id) ?? 0, (name) => renameSpecies(species.id, name), reload),
    h("h3", { class: "overline" }, "Razas"),
    h(
      "div",
      { class: "catalogue-list" },
      ...species.breeds.map((breed) => editableName(breed.name, usage.breeds.get(breed.id) ?? 0, (name) => renameBreed(breed.id, name), reload)),
    ),
    nameForm("Nueva raza", "", "Añadir raza", (name) => createBreed(species.id, name), reload),
  );
}

/** CU-42 · /admin/catalogos: add and rename species and breeds. */
export async function renderAdminCatalogues(root: HTMLElement): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  if (user.role !== "ADMIN") {
    navigate("/inicio", { replace: true });
    return;
  }

  const reload = () => void renderAdminCatalogues(root);
  let list: Node;
  try {
    const [{ species }, counts] = await Promise.all([getBreeds(), getCatalogueUsage()]);
    const usage: Usage = {
      species: new Map(counts.species.map((s) => [s.id, s.pets])),
      breeds: new Map(counts.breeds.map((b) => [b.id, b.pets])),
    };
    list = h("div", { class: "shelter-list" }, ...species.map((s) => speciesCard(s, usage, reload)));
  } catch (error) {
    list = notice("error", error instanceof ApiError ? error.message : "No se han podido cargar los catálogos.");
  }

  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("p", { class: "overline" }, "Administración"),
      h("h1", { class: "display" }, "Catálogos"),
      h("p", { class: "muted" }, "Especies y razas que las protectoras eligen al crear una ficha."),
      nameForm("Nueva especie", "", "Añadir especie", createSpecies, reload),
      list,
    ]),
  );
}
