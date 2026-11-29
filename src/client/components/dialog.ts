import { addQuickReason, checkReason } from "../dialog-text.js";
import { h } from "../dom.js";

/** "danger" is for destructive actions: red confirm button and the first focus on Cancelar. */
export type DialogTone = "default" | "danger";

export interface ConfirmDialogOptions {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone: DialogTone;
}

export interface ReasonDialogOptions extends ConfirmDialogOptions {
  /** Visible label of the text area. */
  label: string;
  /** RN-123, RN-129, RN-131: the dialog cannot be confirmed with an empty text. */
  required: boolean;
  /** Ready-made phrases shown as chips; one click adds it to the text. */
  quickReasons?: string[];
  /** Error shown under the field when a required reason is left empty. */
  emptyError?: string;
  /** Help under the field, e.g. who will read the reason. */
  hint?: string;
}

let nextId = 0;

/**
 * Opens a modal `<dialog>` (T-47: own dialogs instead of the browser ones). `onConfirm` gives
 * the value to resolve with, or undefined to keep the dialog open (e.g. an invalid field).
 * Esc and Cancelar resolve `cancelValue`; the focus goes back to whatever opened the dialog.
 */
function openModal<T>(options: ConfirmDialogOptions, content: Node[], onConfirm: () => T | undefined, cancelValue: T, firstFocus?: HTMLElement): Promise<T> {
  const id = `modal-${String(++nextId)}`;
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const cancel = h("button", { type: "button", class: "button button--secondary" }, options.cancelLabel ?? "Cancelar");
  const accept = h(
    "button",
    { type: "button", class: `button ${options.tone === "danger" ? "button--danger" : "button--primary"}` },
    options.confirmLabel,
  );
  const dialog = h(
    "dialog",
    { class: `modal modal--${options.tone}`, "aria-labelledby": `${id}-title`, "aria-describedby": `${id}-body` },
    h("h2", { class: "modal__title", id: `${id}-title` }, options.title),
    h("p", { class: "modal__body", id: `${id}-body` }, options.body),
    ...content,
    h("div", { class: "modal__actions" }, cancel, accept),
  );

  return new Promise<T>((resolve) => {
    let result = cancelValue;
    cancel.addEventListener("click", () => dialog.close());
    accept.addEventListener("click", () => {
      const value = onConfirm();
      if (value === undefined) return;
      result = value;
      dialog.close();
    });
    // Esc fires "cancel" and then "close" without touching `result`, so it resolves `cancelValue`.
    dialog.addEventListener("close", () => {
      dialog.remove();
      if (opener?.isConnected) opener.focus();
      resolve(result);
    });
    document.body.append(dialog);
    dialog.showModal();
    (options.tone === "danger" ? cancel : (firstFocus ?? accept)).focus();
  });
}

/** Asks for confirmation; resolves true only when the confirm button is pressed. */
export function confirmDialog(options: ConfirmDialogOptions): Promise<boolean> {
  return openModal(options, [], () => true, false);
}

/**
 * Asks for a reason in a text area, with optional quick phrases. Resolves the trimmed text
 * ("" when optional and left empty), or null when cancelled.
 */
export function reasonDialog(options: ReasonDialogOptions): Promise<string | null> {
  const id = `modal-${String(++nextId)}-reason`;
  const textarea = h("textarea", { id, rows: "4", maxlength: "1000", required: options.required, "aria-describedby": `${id}-error` });
  const error = h("p", { class: "field__error", id: `${id}-error` });
  const field = h(
    "div",
    { class: "field" },
    h("div", { class: "field__label-row" }, h("label", { for: id }, options.required ? `${options.label} (obligatorio)` : `${options.label} (opcional)`)),
    textarea,
    options.hint ? h("p", { class: "field__hint" }, options.hint) : null,
    error,
  );
  const clearError = (): void => {
    field.classList.remove("field--invalid");
    textarea.removeAttribute("aria-invalid");
    error.textContent = "";
  };
  textarea.addEventListener("input", clearError);

  const chips = (options.quickReasons ?? []).map((phrase) => {
    const chip = h("button", { type: "button", class: "chip" }, phrase);
    chip.addEventListener("click", () => {
      textarea.value = addQuickReason(textarea.value, phrase);
      clearError();
      textarea.focus();
    });
    return chip;
  });
  const content: Node[] = [field];
  if (chips.length > 0) content.push(h("div", { class: "chips modal__chips", role: "group", "aria-label": "Frases rápidas" }, ...chips));

  return openModal<string | null>(
    options,
    content,
    () => {
      const checked = checkReason(textarea.value, options.required, options.emptyError ?? "Indica el motivo.");
      if ("reason" in checked) return checked.reason;
      field.classList.add("field--invalid");
      textarea.setAttribute("aria-invalid", "true");
      error.textContent = `✕ ${checked.error}`;
      textarea.focus();
      return undefined;
    },
    null,
    textarea,
  );
}
