import { h } from "../dom.js";

/** Initials for the avatar when the shelter has no logo ("Huellas de Valencia" → "HV"). */
function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter((word) => /^\p{Lu}/u.test(word))
      .slice(0, 2)
      .map((word) => word[0])
      .join("") || name.slice(0, 1).toUpperCase()
  );
}

export type AvatarSize = "small" | "medium" | "large";

/** The shelter's logo in a round oat frame; its initials when it has none (decorative: the name sits beside it). */
export function shelterAvatar(name: string, logoUrl: string | null, size: AvatarSize = "medium"): HTMLElement {
  return h(
    "span",
    { class: `shelter-avatar shelter-avatar--${size}`, "aria-hidden": "true" },
    logoUrl ? h("img", { class: "shelter-avatar__logo", src: logoUrl, alt: "" }) : initials(name),
  );
}

/** 30/11 · Wherever a shelter is named, its logo goes beside the name. With `href`, the pair is one link. */
export function shelterName(name: string, logoUrl: string | null, href?: string): HTMLElement {
  const children = [shelterAvatar(name, logoUrl, "small"), h("span", { class: "shelter-name__text" }, name)];
  return href ? h("a", { class: "shelter-name", href }, ...children) : h("span", { class: "shelter-name" }, ...children);
}
