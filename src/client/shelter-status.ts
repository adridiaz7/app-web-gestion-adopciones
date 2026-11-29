import type { SessionResponse } from "../shared/api.js";

/** RN-22: the fixed notice of a shelter that is not validated yet, or null when there is none. */
export function pendingValidationText(user: Pick<SessionResponse["user"], "role" | "shelterValidationStatus">): string | null {
  if (user.role !== "SHELTER" || user.shelterValidationStatus === "VALIDATED") return null;
  return "Tu protectora está pendiente de validación: tus mascotas aún no son visibles para los adoptantes";
}

/** CU-14, CU-28: the link text of a pet with pending adoption requests, or null without any. */
export function pendingRequestsLabel(count: number): string | null {
  if (count === 0) return null;
  return `${String(count)} ${count === 1 ? "solicitud" : "solicitudes"} · Comparar`;
}
