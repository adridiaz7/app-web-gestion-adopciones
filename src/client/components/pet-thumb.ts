import { h } from "../dom.js";
import { petPlaceholder } from "./pet-placeholder.js";

/** A pet's main photo as a small square, or the G3 drawing when it has none. Decorative: the name goes next to it. */
export function petThumb(photoUrl: string | null): HTMLElement {
  return photoUrl
    ? h("img", { class: "visit-row__photo", src: photoUrl, alt: "" })
    : petPlaceholder("visit-row__photo visit-row__photo--empty", { caption: false });
}
