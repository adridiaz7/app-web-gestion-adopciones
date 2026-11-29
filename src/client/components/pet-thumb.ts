import { h } from "../dom.js";

/** A pet's main photo as a small square, or a paw when it has none. Decorative: the name goes next to it. */
export function petThumb(photoUrl: string | null): HTMLElement {
  return photoUrl
    ? h("img", { class: "visit-row__photo", src: photoUrl, alt: "" })
    : h("div", { class: "visit-row__photo visit-row__photo--empty", "aria-hidden": "true" }, "🐾");
}
