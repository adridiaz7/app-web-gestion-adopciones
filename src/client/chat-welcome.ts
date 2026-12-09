// CU-33 (owner's decision of 08/12/2026): what an empty chat says after a visit request, so the
// adopter does not land on a blank conversation. Shown only, never stored as a message. No DOM here.
import { madridTime } from "./madrid-time.js";

const DAY = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  weekday: "long",
  day: "numeric",
  month: "long",
});

export interface ChatWelcome {
  title: string;
  text: string;
}

export function chatWelcome(visit: {
  petName: string;
  startsAt: string;
  endsAt: string;
}): ChatWelcome {
  const day = DAY.format(new Date(visit.startsAt));
  return {
    title: `Has solicitado una visita para ${visit.petName}`,
    text:
      `${day.charAt(0).toUpperCase()}${day.slice(1)}, de ${madridTime(visit.startsAt)} a ${madridTime(visit.endsAt)}. ` +
      "Mientras tanto, puedes escribir aquí a la protectora: pregúntale lo que quieras sobre su carácter o sus rutinas.",
  };
}

const SHORT = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  weekday: "short",
  day: "numeric",
  month: "short",
});

/** CU-33 (09/12/2026): the strip under the chat's header, about the pet of the latest visit. */
export function chatContextLine(visit: {
  petName: string;
  startsAt: string;
  endsAt: string;
}): { title: string; when: string } {
  return {
    title: `Visita para ${visit.petName}`,
    when: `${SHORT.format(new Date(visit.startsAt))} · ${madridTime(visit.startsAt)}`,
  };
}
