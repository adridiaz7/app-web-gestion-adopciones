/**
 * T-47: the single status → colour family map shared by every badge (visits, adoptions, pets,
 * the shelter's inbox and home), following the table in DESIGN.md. No DOM here, so it can be tested.
 */
export type StatusTone = "sky" | "success" | "error" | "warning" | "muted" | "neutral" | "apricot";

export type StatusKind = "visit" | "adoption" | "pet";

const TONES: Record<StatusKind, Record<string, StatusTone>> = {
  visit: {
    PENDING: "neutral",
    CONFIRMED: "sky",
    COMPLETED: "success",
    REJECTED: "error",
    NO_SHOW: "error",
    EXPIRED: "warning",
    CANCELLED: "muted",
    VOIDED: "muted",
  },
  adoption: {
    PENDING: "neutral",
    APPROVED: "sky",
    COMPLETED: "success",
    REJECTED: "error",
    NOT_SELECTED: "muted",
    CANCELLED: "muted",
    VOIDED: "muted",
    RETURNED: "muted",
  },
  pet: {
    AVAILABLE: "sky",
    RESERVED: "apricot",
    ADOPTED: "apricot",
    UNLISTED: "muted",
  },
};

export function statusTone(kind: StatusKind, status: string): StatusTone {
  return TONES[kind][status] ?? "neutral";
}
