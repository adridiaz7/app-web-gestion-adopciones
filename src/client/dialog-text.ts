/** Same limit as the server's reason schemas. */
const REASON_MAX = 1000;

/**
 * The reason typed in a reason dialog, trimmed. RN-123 (rejecting an adoption) and RN-129, RN-131
 * (cancelling or returning one) make it required: then an empty text gives `emptyError`.
 */
export function checkReason(text: string, required: boolean, emptyError: string): { reason: string } | { error: string } {
  const reason = text.trim();
  if (required && reason === "") return { error: emptyError };
  if (reason.length > REASON_MAX) return { error: `El motivo no puede tener más de ${String(REASON_MAX)} caracteres.` };
  return { reason };
}

/** A quick reason chip: fills an empty text, or goes after what is already written (never twice). */
export function addQuickReason(current: string, phrase: string): string {
  const text = current.trimEnd();
  if (text === "") return phrase;
  if (text.includes(phrase)) return text;
  return `${text} ${phrase}`;
}

/** RN-124: what approving a candidate does, for the confirmation dialog. */
export function approvalBody(adopterName: string, petName: string, otherCandidates: number): string {
  const others =
    otherCandidates === 0
      ? ""
      : otherCandidates === 1
        ? " El otro candidato quedará como no seleccionado."
        : ` Los otros ${String(otherCandidates)} candidatos quedarán como no seleccionados.`;
  return `Vas a elegir a ${adopterName} para ${petName}. Pasará a Reservada.${others} Se anularán las visitas que aún tenga abiertas y avisaremos a todos.`;
}
