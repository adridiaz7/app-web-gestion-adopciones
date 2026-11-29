import type { IconName } from "./icon-names.js";

/** Reminders and deadlines: what is waiting on time, not a change of state. */
const CLOCK_TYPES = new Set(["VISIT_REMINDER", "ADOPTION_PENDING_REMINDER", "HANDOVER_REMINDER", "ADOPTION_OVERDUE"]);

/** T-47, flujo 4: the icon of each notification type (no DOM here, so it can be unit-tested). */
export function notificationIcon(type: string): IconName {
  if (CLOCK_TYPES.has(type)) return "clock";
  if (type === "FAVORITE_STATUS_CHANGED") return "heart";
  if (type === "NEW_COMPATIBLE_PET" || type === "PET_AVAILABLE_AGAIN") return "paw";
  if (type === "ADOPTER_BLOCKED" || type === "BLOCK_LIFTED") return "shield";
  if (type.startsWith("INCIDENT_")) return "alert";
  if (type.startsWith("VISIT_")) return "calendar";
  if (type.startsWith("ADOPTION_")) return "document";
  return "bell";
}
