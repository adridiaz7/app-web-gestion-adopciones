/**
 * T-47 (adopter home, option A, 30/11/2026): four counters at the top, what is pending at a
 * glance. The ones with something come first, in a fixed order; the ones at zero go last, so
 * there is no gap between them. No DOM here, so it can be unit-tested in Node.
 */
import { byUrgency } from "./home-order.js";
import type { PetProcess, ProcessStep } from "./process-status.js";
import { plural, shortDateTime } from "./short-date.js";

export type HomeTileKey = "todo" | "visits" | "messages" | "favorites";

export interface HomeTile {
  key: HomeTileKey;
  count: number;
  label: string;
  hint: string;
  href: string;
  /** At zero: shown dimmed, after the others. */
  done: boolean;
}

export interface HomeTileInput {
  /** The adopter's processes (processByPet, already confirmed by the server). */
  items: PetProcess[];
  /** Unread messages per conversation. */
  unread: { shelterName: string; unread: number }[];
  favorites: number;
}

/** The id of the "Te toca a ti" section, where the first counter jumps. */
export const YOUR_TURN_ID = "inicio-te-toca";

/** The steps of "Te toca a ti": the home's first group and its counter count the same ones. */
export const YOUR_TURN_STEPS: ProcessStep[] = ["CAN_ADOPT", "APPROVED"];

/** What the adopter has to do with that pet, in words. */
const todoText = (item: PetProcess): string =>
  item.status.step === "APPROVED" ? `Acordar la entrega de ${item.petName}` : `Pedir la adopción de ${item.petName}`;

export function homeTiles({ items, unread, favorites }: HomeTileInput): HomeTile[] {
  const ordered = byUrgency(items);
  const todo = ordered.filter((item) => YOUR_TURN_STEPS.includes(item.status.step));
  const visits = ordered.filter((item) => item.status.step === "VISIT_CONFIRMED");
  const writers = unread.filter((c) => c.unread > 0);
  const messages = writers.reduce((sum, c) => sum + c.unread, 0);

  const [firstTodo] = todo;
  const [firstVisit] = visits;
  const tiles: HomeTile[] = [
    {
      key: "todo",
      count: todo.length,
      label: plural(todo.length, "cosa por hacer", "cosas por hacer"),
      hint: firstTodo ? `${todoText(firstTodo)}${todo.length > 1 ? ` y ${String(todo.length - 1)} más` : ""}` : "Al día",
      href: `#${YOUR_TURN_ID}`,
      done: todo.length === 0,
    },
    {
      key: "visits",
      count: visits.length,
      label: plural(visits.length, "visita próxima", "visitas próximas"),
      hint: firstVisit?.status.visit ? `${shortDateTime(firstVisit.status.visit.startsAt)} · ${firstVisit.petName}` : "Sin visitas programadas",
      href: "/visitas",
      done: visits.length === 0,
    },
    {
      key: "messages",
      count: messages,
      label: plural(messages, "mensaje sin leer", "mensajes sin leer"),
      hint: writers.length === 0 ? "Al día" : writers.length === 1 ? `De ${writers[0]?.shelterName ?? ""}` : `De ${String(writers.length)} protectoras`,
      href: "/mensajes",
      done: messages === 0,
    },
    {
      key: "favorites",
      count: favorites,
      label: plural(favorites, "favorita", "favoritas"),
      hint: favorites === 0 ? "Aún no tienes ninguna" : plural(favorites, "Ver tu favorita", "Ver tus favoritas"),
      href: "/favoritos",
      done: favorites === 0,
    },
  ];
  // The ones with something first, the ones at zero last; each group keeps the fixed order.
  return [...tiles.filter((t) => !t.done), ...tiles.filter((t) => t.done)];
}
