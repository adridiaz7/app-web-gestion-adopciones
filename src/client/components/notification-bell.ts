import type { UserNotification } from "../../shared/api.js";
import type { SessionUser } from "../api/auth.js";
import { getUnreadCount, listNotifications, markAllNotificationsRead, markNotificationRead } from "../api/notifications.js";
import { h } from "../dom.js";
import { notificationIcon } from "../notification-icon.js";
import { notificationHref } from "../notification-link.js";
import { notificationWhen } from "../notification-when.js";
import { icon } from "./icons.js";

/** How often the counter is refreshed (specifications §5: polling, longer than the chat's). */
const POLL_MS = 60 * 1000;
/** How many notifications the dropdown shows; the rest are on /notificaciones. */
const DROPDOWN_SIZE = 5;

/**
 * CU-34: one notification. Clicking it marks it as read and opens what it links to (RN-142),
 * if there is a screen for it.
 */
export function notificationItem(notification: UserNotification, role: SessionUser["role"], onOpen?: () => void): HTMLElement {
  const href = notificationHref(notification.link, role);
  const item = h(
    href ? "a" : "div",
    { class: `notification${notification.read ? "" : " notification--unread"}`, ...(href ? { href } : {}) },
    // T-47, flujo 4: an icon per type (calendar, document, clock, heart…).
    h("span", { class: "notification__icon" }, icon(notificationIcon(notification.type))),
    h(
      "div",
      { class: "notification__text" },
      h("strong", {}, notification.title),
      h("p", {}, notification.body),
      h("p", { class: "notification__when" }, notificationWhen(notification.createdAt, Date.now())),
    ),
    // Flow 4: the dot is drawn, and the words are read.
    notification.read ? null : h("span", { class: "notification__dot", "aria-hidden": "true" }),
    notification.read ? null : h("span", { class: "visually-hidden" }, "Sin leer"),
  );
  // The router opens the link (it handles every internal <a>).
  item.addEventListener("click", () => {
    onOpen?.();
    if (!notification.read) void markNotificationRead(notification.id).catch(() => undefined);
  });
  return item;
}

/**
 * CU-34 · the bell at the top right of the logged-in area, with a dot and the number of unread
 * notifications, refreshed by polling while it is on the page. It opens a dropdown with the
 * latest ones, "Marcar como leídas" and "Ver todas".
 */
export function notificationBell(user: SessionUser): HTMLElement {
  const count = h("span", { class: "bell__count", hidden: true });
  const button = h("button", { type: "button", class: "bell", "aria-label": "Notificaciones", "aria-expanded": "false" }, icon("bell"), count);
  const list = h("div", { class: "bell__list" });
  const markAll = h("button", { type: "button", class: "link-button" }, "Marcar como leídas");
  const panel = h(
    "div",
    { class: "card bell__panel", hidden: true },
    h("div", { class: "bell__header" }, h("strong", {}, "Notificaciones"), markAll),
    list,
    h("a", { class: "bell__all", href: "/notificaciones" }, "Ver todas"),
  );
  const wrapper = h("div", { class: "bell-wrapper" }, button, panel);
  count.addEventListener("animationend", () => count.classList.remove("bell__count--new"));

  // 1/12/2026: when the polling brings more unread notifications, the number pops once, so a
  // change nobody caused does not go unnoticed (not on the first count, never when it drops).
  let lastUnread: number | null = null;
  const showCount = (unread: number): void => {
    if (lastUnread !== null && unread > lastUnread) {
      count.classList.remove("bell__count--new");
      void count.offsetWidth; // restart the animation if it is still running
      count.classList.add("bell__count--new");
    }
    lastUnread = unread;
    count.hidden = unread === 0;
    count.textContent = unread > 9 ? "9+" : String(unread);
    button.setAttribute("aria-label", unread === 0 ? "Notificaciones" : `Notificaciones: ${String(unread)} sin leer`);
  };
  const close = (): void => {
    panel.hidden = true;
    button.setAttribute("aria-expanded", "false");
  };
  // Flow 4: Esc and a click outside close the dropdown.
  // Each listener removes itself once this bell has left the page.
  const onKey = (event: KeyboardEvent): void => {
    if (!wrapper.isConnected) {
      document.removeEventListener("keydown", onKey);
      return;
    }
    if (event.key === "Escape" && !panel.hidden) {
      close();
      button.focus();
    }
  };
  const onClick = (event: MouseEvent): void => {
    if (!wrapper.isConnected) {
      document.removeEventListener("click", onClick);
      return;
    }
    if (!panel.hidden && event.target instanceof Node && !wrapper.contains(event.target)) close();
  };
  document.addEventListener("keydown", onKey);
  document.addEventListener("click", onClick);
  const load = (): void => {
    list.replaceChildren(h("p", { class: "muted bell__empty" }, "Cargando…"));
    listNotifications().then(
      ({ notifications, unread }) => {
        showCount(unread);
        const latest = notifications.slice(0, DROPDOWN_SIZE);
        list.replaceChildren(
          ...(latest.length === 0
            ? [h("p", { class: "muted bell__empty" }, "No tienes notificaciones.")]
            : latest.map((notification) => notificationItem(notification, user.role, close))),
        );
      },
      () => list.replaceChildren(h("p", { class: "muted bell__empty" }, "No se han podido cargar las notificaciones.")),
    );
  };

  button.addEventListener("click", () => {
    if (!panel.hidden) {
      close();
      return;
    }
    panel.hidden = false;
    button.setAttribute("aria-expanded", "true");
    load();
  });
  markAll.addEventListener("click", () => {
    markAllNotificationsRead().then(({ unread }) => {
      showCount(unread);
      load();
    }, () => undefined);
  });

  // Polling: stops by itself once the layout has been replaced by another screen.
  const refresh = (): void => {
    getUnreadCount().then(({ unread }) => {
      showCount(unread);
    }, () => undefined);
  };
  refresh();
  const timer = window.setInterval(() => {
    if (!wrapper.isConnected) {
      window.clearInterval(timer);
      return;
    }
    refresh();
  }, POLL_MS);

  return wrapper;
}
