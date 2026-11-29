import type { SessionUser } from "../api/auth.js";
import { pendingValidationText } from "../shelter-status.js";
import { notice } from "./notice.js";

/** RN-22: the fixed notice of a shelter not validated yet; nothing for a validated one. */
export function validationNotice(user: SessionUser): HTMLElement[] {
  const text = pendingValidationText(user);
  return text ? [notice("warning", text)] : [];
}
