import type { ConversationContextResponse, ChatMessage, ConversationMessagesResponse, ConversationSummary } from "../../shared/api.js";
import { currentUser } from "../api/auth.js";
import { getConversationContext, getMessages, listConversations, sendChatPhoto, sendMessage } from "../api/chat.js";
import { chatContextLine, chatWelcome } from "../chat-welcome.js";
import { ApiError } from "../api/client.js";
import { appLayout } from "../components/app-layout.js";
import { navFor } from "../components/nav.js";
import { emptyState } from "../components/empty-state.js";
import { icon } from "../components/icons.js";
import { notice } from "../components/notice.js";
import { shelterAvatar } from "../components/shelter-avatar.js";
import { h, mount, queryParam } from "../dom.js";
import { madridTime } from "../madrid-time.js";
import { navigate } from "../router.js";

/** How often an open conversation asks for new messages (specifications §5: polling). */
const POLL_MS = 5 * 1000;

const SHORT_DAY = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "short" });
const errorText = (error: unknown, fallback: string): string => (error instanceof ApiError ? error.message : fallback);

/** Initials of a name for the avatar circle. */
const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

/** 30/11: the adopter talks to shelters, so their logo stands for them; a shelter sees the adopter's initials. */
const otherAvatar = (name: string, logoUrl: string | null, adopter: boolean): HTMLElement =>
  adopter ? shelterAvatar(name, logoUrl, "small") : h("span", { class: "avatar", "aria-hidden": "true" }, initials(name));

function conversationLink(conversation: ConversationSummary, current: boolean, adopter: boolean): HTMLElement {
  const when = conversation.lastMessageAt ? SHORT_DAY.format(new Date(conversation.lastMessageAt)) : "";
  return h(
    "a",
    { class: `chat-list__item${current ? " chat-list__item--current" : ""}`, href: `/mensajes?c=${String(conversation.id)}`, "aria-current": current ? "page" : undefined },
    otherAvatar(conversation.otherName, conversation.shelterLogoUrl, adopter),
    h(
      "span",
      { class: "chat-list__text" },
      h("strong", {}, conversation.otherName),
      h("span", { class: "muted chat-list__preview" }, conversation.lastMessage ?? "Sin mensajes todavía"),
    ),
    h(
      "span",
      { class: "chat-list__meta" },
      h("span", { class: "muted" }, when),
      conversation.unread > 0 ? h("span", { class: "chat-list__unread" }, String(conversation.unread)) : null,
    ),
  );
}

function messageBubble(message: ChatMessage): HTMLElement {
  return h(
    "div",
    { class: `chat-message${message.mine ? " chat-message--mine" : ""}` },
    // Flow 6: between two people the other's name is already in the header; it is only read aloud.
    message.mine ? null : h("span", { class: "visually-hidden" }, `${message.senderName}: `),
    message.photoUrl ? h("img", { class: "chat-message__photo", src: message.photoUrl, alt: "Foto enviada en el chat" }) : null,
    message.body ? h("p", { class: "chat-message__body" }, message.body) : null,
    h(
      "p",
      { class: "chat-message__time" },
      `${SHORT_DAY.format(new Date(message.createdAt))}, ${madridTime(message.createdAt)}${message.mine && message.read ? " · Leído" : ""}`,
    ),
  );
}

/** 09/12/2026: the strip under the header, with the pet of the latest visit; both parties see it. */
function contextStrip(context: ConversationContextResponse | null, adopter: boolean): HTMLElement | null {
  if (!context?.latestVisit || !context.latestPet) return null;
  const line = chatContextLine(context.latestVisit);
  const pet = context.latestPet;
  return h(
    "div",
    { class: "chat-context" },
    pet.photoUrl ? h("img", { class: "chat-context__photo", src: pet.photoUrl, alt: "" }) : h("span", { class: "chat-context__photo chat-context__photo--empty" }, icon("paw", 18)),
    h("div", { class: "chat-context__text" }, h("p", { class: "chat-context__title" }, line.title), h("p", { class: "chat-context__when" }, line.when)),
    // RN-58, RN-77: a reserved, adopted or hidden pet has no public page, so the strip then only names it.
    pet.visible
      ? h(
          "a",
          { class: "chat-context__link", href: adopter ? `/mascotas/${String(pet.id)}` : `/protectora/mascotas/${String(pet.id)}`, "aria-label": `Ver ficha de ${context.latestVisit.petName}` },
          "Ver ficha",
        )
      : null,
  );
}

/**
 * CU-33: one open conversation. It polls for new messages while it is on the page. The form
 * is hidden when nobody can write (RN-136, RN-13), and the fixed notice is shown (RN-198).
 */
function conversationPanel(id: number, first: ConversationMessagesResponse, adopter: boolean, context: ConversationContextResponse | null = null): HTMLElement {
  const welcome = adopter && context?.latestVisit ? chatWelcome(context.latestVisit) : null;
  // Flow 4: new messages are announced; an empty conversation suggests how to start.
  // 08/12/2026: after a visit request, the adopter's empty chat says which visit it is about.
  const starter = (): HTMLElement =>
    h(
      "div",
      { class: "chat-thread__starter" },
      h("p", { class: "chat-thread__starter-title" }, welcome?.title ?? "Todavía no hay mensajes"),
      h("p", { class: "muted" }, welcome?.text ?? "Pregunta lo que quieras antes de la visita: su carácter, sus rutinas o cómo es la protectora."),
    );
  const list = h(
    "div",
    { class: "chat-thread__messages", role: "log", "aria-live": "polite", "aria-label": "Mensajes" },
    ...(first.messages.length === 0 ? [starter()] : first.messages.map(messageBubble)),
  );
  let lastId = first.messages.at(-1)?.id ?? 0;
  const message = h("div", {});

  const append = (messages: ChatMessage[]): void => {
    const fresh = messages.filter((m) => m.id > lastId);
    if (fresh.length === 0) return;
    list.querySelector(".chat-thread__starter")?.remove();
    list.append(...fresh.map(messageBubble));
    lastId = fresh.at(-1)?.id ?? lastId;
    list.scrollTop = list.scrollHeight;
  };

  const panel = h(
    "section",
    { class: "chat-thread" },
    h(
      "header",
      { class: "chat-thread__header" },
      // T-56: on phones the thread fills the screen, so it has its own way back to the list.
      h("a", { class: "chat-thread__back", href: "/mensajes", "aria-label": "Volver a las conversaciones" }, icon("arrowLeft", 20)),
      otherAvatar(first.conversation.otherName, first.conversation.shelterLogoUrl, adopter),
      h("strong", {}, first.conversation.otherName),
      // CU-22: the shelter opens the adopter's profile (and its notes) straight from the chat.
      first.conversation.adopterId === undefined
        ? null
        : h(
            "a",
            {
              class: "chat-thread__profile",
              href: `/protectora/adoptantes/${String(first.conversation.adopterId)}`,
              "aria-label": `Ver perfil de ${first.conversation.otherName}`,
            },
            "Ver perfil",
          ),
    ),
    contextStrip(context, adopter),
    first.conversation.notice ? notice("warning", first.conversation.notice) : null,
    list,
    message,
  );

  if (first.conversation.canWrite) {
    const text = h("input", { type: "text", name: "body", maxlength: "2000", placeholder: "Escribe un mensaje…", "aria-label": "Mensaje", autocomplete: "off" });
    const photo = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp", class: "visually-hidden", id: "chat-photo" });
    const send = h("button", { type: "submit", class: "button button--primary" }, "Enviar");
    const form = h(
      "form",
      { class: "chat-thread__form" },
      h("label", { class: "chat-thread__attach", for: "chat-photo", title: "Enviar una foto" }, icon("clip", 20), h("span", { class: "visually-hidden" }, "Enviar una foto")),
      photo,
      text,
      send,
    );
    const done = (sent: ChatMessage): void => {
      message.replaceChildren();
      append([sent]);
    };
    const fail = (error: unknown): void => {
      message.replaceChildren(notice("error", errorText(error, "No se ha podido enviar el mensaje.")));
    };
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const body = text.value.trim();
      if (!body) return;
      send.disabled = true;
      sendMessage(id, { body })
        .then(({ message: sent }) => {
          text.value = "";
          done(sent);
        }, fail)
        .finally(() => {
          send.disabled = false;
        });
    });
    photo.addEventListener("change", () => {
      const file = photo.files?.[0];
      if (!file) return;
      sendChatPhoto(id, file).then(({ message: sent }) => {
        done(sent);
      }, fail);
      photo.value = "";
    });
    panel.append(form);
  }

  const timer = window.setInterval(() => {
    if (!panel.isConnected) {
      window.clearInterval(timer);
      return;
    }
    getMessages(id, lastId).then(({ messages }) => {
      append(messages);
    }, () => undefined);
  }, POLL_MS);

  queueMicrotask(() => {
    list.scrollTop = list.scrollHeight;
  });
  return panel;
}

/** CU-33 · /mensajes: the user's conversations and, with ?c=<id>, one of them. */
export async function renderMessages(root: HTMLElement): Promise<void> {
  const user = await currentUser();
  if (!user) {
    navigate("/iniciar-sesion", { replace: true });
    return;
  }
  if (user.role !== "ADOPTER" && user.role !== "SHELTER") {
    navigate("/inicio", { replace: true });
    return;
  }

  const selected = Number(queryParam("c")) || null;
  let content: Node;
  try {
    const { conversations } = await listConversations();
    const listPanel = h(
      "nav",
      { class: "chat-list", "aria-label": "Conversaciones" },
      ...(conversations.length === 0
        ? [h("p", { class: "muted chat-list__empty" }, "Sin conversaciones")]
        : conversations.map((conversation) => conversationLink(conversation, conversation.id === selected, user.role === "ADOPTER"))),
    );
    // G4: with no conversation yet, the thread side says how one opens; otherwise, to pick one.
    let right: Node = h(
      "div",
      { class: "chat-thread chat-thread--empty" },
      conversations.length === 0
        ? user.role === "ADOPTER"
          ? emptyState({
              illustration: "chat",
              title: "Todavía no tienes conversaciones",
              text: "La conversación con una protectora se abre al pedir tu primera visita. Así podrás preguntarle lo que quieras.",
              action: { label: "Explorar mascotas", href: "/mascotas" },
            })
          : emptyState({
              illustration: "chat",
              title: "Todavía no tienes conversaciones",
              text: "Se abren cuando un adoptante pide una visita a una de tus mascotas.",
            })
        : emptyState({
            illustration: "chat",
            title: "Elige una conversación",
            text: "Púlsala en la lista para leer los mensajes y contestar.",
          }),
    );
    if (selected) {
      try {
        const first = await getMessages(selected);
        const adopter = user.role === "ADOPTER";
        // The context feeds the strip and the welcome (shown only, never stored); without it the chat still opens.
        const context = await getConversationContext(selected).catch(() => null);
        right = conversationPanel(selected, first, adopter, context);
      } catch (error) {
        right = h(
          "div",
          { class: "chat-thread chat-thread--empty" },
          // T-56: on phones the list is hidden while a conversation is open, so the error keeps the way back.
          h("a", { class: "chat-thread__back", href: "/mensajes", "aria-label": "Volver a las conversaciones" }, icon("arrowLeft", 20)),
          notice("error", errorText(error, "No se ha podido abrir la conversación.")),
        );
      }
    }
    // T-56: on phones only one side shows: the list, or the conversation once one is open.
    // With no conversation at all, the thread side carries the explanation and the way to start one.
    const state = selected ? " chat--open" : conversations.length === 0 ? " chat--empty" : "";
    content = h("div", { class: `card chat${state}` }, listPanel, right);
  } catch (error) {
    content = notice("error", errorText(error, "No se han podido cargar tus conversaciones."));
  }

  mount(
    root,
    appLayout(user, navFor(user.role), [
      h("h1", { class: "display" }, "Mensajes"),
      h(
        "p",
        { class: "page-lead" },
        user.role === "ADOPTER" ? "Habla con las protectoras de las mascotas que te interesan." : "Los adoptantes te escriben tras pedir una visita.",
      ),
      content,
    ]),
  );
}
