import type { SessionUser } from "../api/auth.js";
import { getAdopterProfile, getShelterProfile } from "../api/profile.js";
import { h } from "../dom.js";
import { shelterAvatar } from "./shelter-avatar.js";

/** The name (and the shelter's logo) shown on the card, kept between pages so they are fetched once per session. */
let cached: { userId: number; name: string; logoUrl: string | null } | null = null;

/** The request in flight, so the avatars and the card of one page share it. */
let pending: { userId: number; name: Promise<string | null> } | null = null;

/** Marks an avatar of the account, so a new logo repaints every copy on screen (sidebar and, on phones, top bar). */
const AVATAR_ATTR = "data-profile-avatar";

/** The initial of the name, or the shelter's logo once it has one. */
function paintAvatar(avatar: HTMLElement): void {
  if (cached === null || String(cached.userId) !== avatar.getAttribute(AVATAR_ATTR)) return;
  avatar.replaceChildren(cached.logoUrl ? shelterAvatar(cached.name, cached.logoUrl) : cached.name.trim().charAt(0).toUpperCase());
}

/** After editing the profile, the card shows the new name. */
export function rememberProfileName(userId: number, name: string): void {
  cached = { userId, name, logoUrl: null };
}

/** After changing or removing the shelter's logo, the card shows it at once. */
export function rememberProfileLogo(logoUrl: string | null): void {
  if (!cached) return;
  cached = { ...cached, logoUrl };
  for (const avatar of document.querySelectorAll<HTMLElement>(`[${AVATAR_ATTR}]`)) paintAvatar(avatar);
}

async function fetchName(user: SessionUser): Promise<string | null> {
  if (user.role === "ADOPTER") {
    const { profile } = await getAdopterProfile();
    cached = { userId: user.id, name: profile.firstName, logoUrl: null };
    return profile.firstName;
  }
  const { profile } = await getShelterProfile();
  cached = { userId: user.id, name: profile.name, logoUrl: profile.logoUrl };
  return profile.name;
}

/** The adopter's first name or the shelter's name (cached: the sidebar and home share one request). */
export async function loadName(user: SessionUser): Promise<string | null> {
  if (cached?.userId === user.id) return cached.name;
  if (pending?.userId !== user.id) {
    const name = fetchName(user).finally(() => {
      if (pending?.name === name) pending = null;
    });
    pending = { userId: user.id, name };
  }
  return pending.name;
}

/** The round avatar of the account: the initial, or the shelter's logo. Decorative; the text next to it names it. */
export function profileAvatar(user: SessionUser, className: string): HTMLElement {
  const avatar = h("span", { class: className, "aria-hidden": "true", [AVATAR_ATTR]: String(user.id) }, "·");
  loadName(user)
    .then((name) => {
      if (name) paintAvatar(avatar);
    })
    .catch(() => undefined);
  return avatar;
}

/**
 * CU-06 · card at the top of the sidebar, "Hola, {nombre} · Ver mi perfil", that opens the
 * profile (the shelter's name in its case). The administrator has no profile to edit.
 */
export function profileCard(user: SessionUser): HTMLElement | null {
  if (user.role === "ADMIN") return null;
  const greeting = h("span", { class: "profile-card__name" }, "Hola");
  const card = h(
    "a",
    { class: "profile-card", href: "/perfil", "aria-current": window.location.pathname.startsWith("/perfil") ? "page" : undefined },
    profileAvatar(user, "profile-card__avatar"),
    h("span", { class: "profile-card__text" }, greeting, h("span", { class: "profile-card__link" }, "Ver mi perfil")),
    h("span", { class: "profile-card__chevron", "aria-hidden": "true" }, "›"),
  );
  loadName(user)
    .then((name) => {
      if (name) greeting.textContent = `Hola, ${name}`;
    })
    .catch(() => undefined);
  return card;
}
