import { confirmDialog, reasonDialog } from "./dialog.js";

/** The visit as the shelter sees it in the inbox and in its slots. */
interface ShelterVisit {
  adopterName: string;
  petName: string;
}

/** T-47: ready-made reasons to reject a visit request (the adopter reads them). */
const REJECT_VISIT_REASONS = [
  "Ese día no podemos atenderte.",
  "Te proponemos otro turno: escríbenos por el chat.",
];

/** CU-24, RN-96: rejecting a visit request, with an optional reason. */
export function rejectVisitDialog(visit: ShelterVisit): Promise<string | null> {
  return reasonDialog({
    title: `¿Rechazar la visita de ${visit.adopterName}?`,
    body: `${visit.adopterName} quería conocer a ${visit.petName}. Le avisaremos de que no puede ser.`,
    label: "Motivo para el adoptante",
    required: false,
    quickReasons: REJECT_VISIT_REASONS,
    confirmLabel: "Rechazar visita",
    cancelLabel: "Volver",
    tone: "danger",
  });
}

/** CU-25, RN-100: the shelter cancels a confirmed visit. */
export function cancelVisitDialog(visit: ShelterVisit): Promise<boolean> {
  return confirmDialog({
    title: `¿Cancelar la visita de ${visit.adopterName}?`,
    body: `Iba a conocer a ${visit.petName}. Le avisaremos y no le contará para el cupo.`,
    confirmLabel: "Cancelar visita",
    cancelLabel: "Volver",
    tone: "danger",
  });
}

/** CU-26, RN-102: registering that the adopter did not come. */
export function noShowDialog(visit: ShelterVisit): Promise<boolean> {
  return confirmDialog({
    title: `¿${visit.adopterName} no acudió a la visita?`,
    body: "No podrá volver a solicitar visitas ni adopciones en tu protectora, y sus visitas y adopciones abiertas en ella se anularán.",
    confirmLabel: "Registrar ausencia",
    cancelLabel: "Volver",
    tone: "danger",
  });
}
