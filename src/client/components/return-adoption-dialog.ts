import { reasonDialog } from "./dialog.js";

/**
 * CU-32, RN-131: the dialog to register that an adopted pet came back; the reason is required.
 * Resolves with the reason, or null if the shelter backs out. Shared by every screen that offers it.
 */
export function returnAdoptionDialog(petName: string): Promise<string | null> {
  return reasonDialog({
    title: `¿${petName} ha vuelto a la protectora?`,
    body: `La adopción quedará como devuelta y ${petName} volverá a estar disponible.`,
    label: "Motivo de la devolución",
    required: true,
    emptyError: "Indica el motivo de la devolución.",
    confirmLabel: "Registrar devolución",
    cancelLabel: "Volver",
    tone: "danger",
  });
}
