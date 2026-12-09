import { changeEmail, changePassword } from "../api/auth.js";
import { h } from "../dom.js";
import { field, onSubmit, submitButton, textValue } from "./form.js";
import { notice } from "./notice.js";

/** Flow 5: one orange per screen ("Guardar cambios"); these go secondary, with their natural width. */
const secondary = (button: HTMLButtonElement): HTMLButtonElement => {
  button.classList.remove("button--primary", "button--block");
  button.classList.add("button--secondary");
  return button;
};

function showResult(form: HTMLFormElement, text: string): void {
  form.querySelector(".form-saved")?.remove();
  const saved = notice("success", text);
  saved.classList.add("form-saved");
  form.prepend(saved);
}

/** CU-49: change the password (with the current one) or the login email (confirmed by a link). */
export function credentialsSection(email: string): HTMLElement {
  const passwordForm = h(
    "form",
    { class: "form account-block" },
    h("h2", { class: "account-block__title" }, "Cambiar la contraseña"),
    field({ name: "currentPassword", label: "Contraseña actual", type: "password", autocomplete: "current-password" }),
    field({ name: "newPassword", label: "Contraseña nueva", type: "password", autocomplete: "new-password", hint: "Al menos 12 caracteres. Puedes usar una frase fácil de recordar." }),
    secondary(submitButton("Cambiar la contraseña", "Cambiando…")),
  );
  onSubmit(passwordForm, async () => {
    await changePassword({ currentPassword: textValue(passwordForm, "currentPassword"), newPassword: textValue(passwordForm, "newPassword") });
    passwordForm.reset();
    showResult(passwordForm, "Tu contraseña se ha cambiado. Hemos cerrado la sesión en tus otros dispositivos.");
  });

  const emailForm = h(
    "form",
    { class: "form account-block" },
    h("h2", { class: "account-block__title" }, "Cambiar el email"),
    h("p", { class: "muted" }, `Ahora entras con ${email}. Te enviaremos un enlace al email nuevo para confirmarlo, y avisaremos del cambio a este.`),
    field({ name: "newEmail", label: "Email nuevo", type: "email", autocomplete: "email" }),
    field({ name: "currentPassword", label: "Contraseña actual", type: "password", autocomplete: "current-password", hint: "La pedimos para asegurarnos de que eres tú." }),
    secondary(submitButton("Enviar el enlace")),
  );
  onSubmit(emailForm, async () => {
    const { message } = await changeEmail({ currentPassword: textValue(emailForm, "currentPassword"), newEmail: textValue(emailForm, "newEmail") });
    emailForm.reset();
    showResult(emailForm, message);
  });

  // 1/12/2026: the two forms side by side; the tab already says "Cuenta", so no title above them.
  return h("section", { class: "card account-grid", "aria-label": "Acceso a tu cuenta" }, passwordForm, emailForm);
}
