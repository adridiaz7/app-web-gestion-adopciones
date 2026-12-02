import type { SessionUser } from "../api/auth.js";
import { getAdopterProfile, getShelterProfile } from "../api/profile.js";
import { h } from "../dom.js";
import { shelterAvatar } from "./shelter-avatar.js";

/** The name (and the shelter's logo) shown on the card, kept between pages so they are fetched once per session. */
let cached: { userId: number; name: string; logoUrl: string | null } | null = null;

/** Repaints the avatar of the card on screen. */
let drawAvatar: () => void = () => undefined;

/** After editing the profile, the card shows the new name. */
export function rememberProfileName(userId: number, name: string): void {
  cached = { userId, name, logoUrl: null };
}

/** After changing or removing the shelter's logo, the card shows it at once. */
export function rememberProfileLogo(logoUrl: string | null): void {
  if (!cached) return;
  cached = { ...cached, logoUrl };
  drawAvatar();
}

/** The adopter's first name or the shelter's name (cached: the sidebar and home share one request). */
export async function loadName(user: SessionUser): Promise<string | null> {
  if (cached?.userId === user.id) return cached.name;
  if (user.role === "ADOPTER") {
    const { profile } = await getAdopterProfile();
    cached = { userId: user.id, name: profile.firstName, logoUrl: null };
    return profile.firstName;
  }
  const { profile } = await getShelterProfile();
  cached = { userId: user.id, name: profile.name, logoUrl: profile.logoUrl };
  return profile.name;
}

/**
 * CU-06 · card at the top of the sidebar, "Hola, {nombre} · Ver mi perfil", that opens the
 * profile (the shelter's name in its case). The administrator has no profile to edit.
 */
export function profileCard(user: SessionUser): HTMLElement | null {
  if (user.role === "ADMIN") return null;
  const avatar = h("span", { class: "profile-card__avatar", "aria-hidden": "true" }, "·");
  const greeting = h("span", { class: "profile-card__name" }, "Hola");
  const card = h(
    "a",
    { class: "profile-card", href: "/perfil", "aria-current": window.location.pathname.startsWith("/perfil") ? "page" : undefined },
    avatar,
    h("span", { class: "profile-card__text" }, greeting, h("span", { class: "profile-card__link" }, "Ver mi perfil")),
    h("span", { class: "profile-card__chevron", "aria-hidden": "true" }, "›"),
  );
  drawAvatar = () => {
    if (cached?.userId !== user.id) return;
    avatar.replaceChildren(cached.logoUrl ? shelterAvatar(cached.name, cached.logoUrl) : cached.name.trim().charAt(0).toUpperCase());
  };
  loadName(user)
    .then((name) => {
      if (!name) return;
      greeting.textContent = `Hola, ${name}`;
      drawAvatar();
    })
    .catch(() => undefined);
  return card;
}
