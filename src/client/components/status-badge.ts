import { h } from "../dom.js";
import { statusTone, type StatusKind } from "../status-tone.js";

/** A status badge coloured by the shared map (status-tone.ts); the label always carries the meaning. */
export function statusBadge(kind: StatusKind, status: string, label: string): HTMLElement {
  return h("span", { class: `badge badge--${statusTone(kind, status)}` }, label);
}
