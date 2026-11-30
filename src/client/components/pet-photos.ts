import type { PetPhotosResponse } from "../../shared/api.js";
import { ApiError } from "../api/client.js";
import { deletePetPhoto, listPetPhotos, reorderPetPhotos, uploadPetPhoto } from "../api/pets.js";
import { h } from "../dom.js";
import { confirmDialog } from "./dialog.js";
import { icon } from "./icons.js";
import { notice } from "./notice.js";

/**
 * CU-15, CU-16: the photos of a pet: add, delete and reorder. The first one is the main
 * photo (RN-51). Every change answers with the new list, which is drawn again.
 */
export function petPhotosSection(petId: number): HTMLElement {
  const section = h("section", { class: "card pet-photos" });

  // RN-50: the maximum comes from the server's configuration, in every answer.
  const draw = ({ photos, maxPhotos }: PetPhotosResponse, message?: Node): void => {
    const input = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true });
    const addButton = h(
      "button",
      { type: "button", class: "button button--secondary button--small", disabled: photos.length >= maxPhotos },
      "Añadir foto",
    );

    const run = async (action: () => Promise<PetPhotosResponse>): Promise<void> => {
      section.querySelectorAll("button").forEach((button) => (button.disabled = true));
      try {
        draw(await action());
      } catch (error) {
        draw({ photos, maxPhotos }, notice("error", error instanceof ApiError ? error.message : "No se ha podido guardar el cambio."));
      }
    };

    addButton.addEventListener("click", () => input.click());
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (file) void run(() => uploadPetPhoto(petId, file));
    });

    const move = (from: number, to: number): number[] => {
      const ids = photos.map((p) => p.id);
      const [moved] = ids.splice(from, 1);
      if (moved !== undefined) ids.splice(to, 0, moved);
      return ids;
    };

    const items = photos.map((photo, index) => {
      // Flow 7: small icon buttons with their names, and "Hacer principal" only where it makes sense.
      const iconButton = (name: Parameters<typeof icon>[0], label: string, disabled = false): HTMLButtonElement =>
        h("button", { type: "button", class: "photo-action", "aria-label": label, title: label, disabled }, icon(name, 18));
      const makeMain = h("button", { type: "button", class: "button button--secondary button--small button--icon" }, icon("star", 16), "Hacer principal");
      const left = iconButton("arrowLeft", "Mover antes", index === 0);
      const right = iconButton("arrowRight", "Mover después", index === photos.length - 1);
      const remove = iconButton("trash", "Eliminar foto");

      makeMain.addEventListener("click", () => void run(() => reorderPetPhotos(petId, move(index, 0))));
      left.addEventListener("click", () => void run(() => reorderPetPhotos(petId, move(index, index - 1))));
      right.addEventListener("click", () => void run(() => reorderPetPhotos(petId, move(index, index + 1))));
      remove.addEventListener("click", () => {
        void confirmDialog({
          title: "¿Eliminar esta foto?",
          body: index === 0 && photos.length > 1 ? "Es la foto principal: la siguiente pasará a serlo." : "Dejará de verse en la ficha. No se puede deshacer.",
          confirmLabel: "Eliminar foto",
          cancelLabel: "Volver",
          tone: "danger",
        }).then((ok) => {
          if (ok) void run(() => deletePetPhoto(petId, photo.id));
        });
      });

      return h(
        "li",
        { class: `pet-photos__item${index === 0 ? " pet-photos__item--main" : ""}` },
        h("img", { src: photo.url, alt: index === 0 ? "Foto principal" : `Foto ${String(index + 1)} de ${String(photos.length)}`, loading: "lazy" }),
        // The main photo is marked in a neutral tone, not in the colour of "Disponible".
        index === 0 ? h("span", { class: "badge badge--neutral badge--icon" }, icon("star", 14), "Principal · sale en la galería") : null,
        h("div", { class: "pet-photos__actions" }, index === 0 ? null : makeMain, left, right, remove),
      );
    });

    section.replaceChildren(
      h(
        "div",
        { class: "page-title" },
        h("h2", {}, "Fotos"),
        addButton,
      ),
      h("p", { class: "muted" }, `${String(photos.length)} de ${String(maxPhotos)} fotos · JPEG, PNG o WebP. La principal es la que sale en la galería.`),
      ...(message ? [message] : []),
      photos.length === 0 ? h("p", { class: "muted" }, "Todavía no hay fotos.") : h("ul", { class: "pet-photos__list" }, ...items),
      input,
    );
  };

  section.append(h("p", { class: "muted" }, "Cargando fotos…"));
  listPetPhotos(petId).then(
    (response) => draw(response),
    (error: unknown) => draw({ photos: [], maxPhotos: 0 }, notice("error", error instanceof ApiError ? error.message : "No se han podido cargar las fotos.")),
  );
  return section;
}
