import { forgotPassword, resetPassword } from "../api/auth.js";
import { getRules } from "../api/rules.js";
import { authPage } from "../components/auth-layout.js";
import { field, onSubmit, submitButton, textValue } from "../components/form.js";
import { notice } from "../components/notice.js";
import { h, mount, queryParam } from "../dom.js";

/** RN-178 with the configured figure (T-61). */
async function linkRule(): Promise<HTMLElement> {
  const rules = await getRules().catch(() => null);
  return h(
    "p",
    { class: "form__note" },
    rules ? `El enlace vale ${String(rules.passwordResetValidityMinutes)} minutos y solo se puede usar una vez.` : "El enlace caduca pronto y solo se puede usar una vez.",
  );
}

const loginAlt = (text: string) =>
  h("p", { class: "auth-card__alt" }, text, h("a", { class: "link", href: "/iniciar-sesion" }, "Iniciar sesión"));

/** CU-05 · /recuperar-contrasena: ask for a reset link. */
export async function renderForgotPassword(root: HTMLElement): Promise<void> {
  const rule = await linkRule();
  const form = h(
    "form",
    { class: "form" },
    field({ name: "email", label: "Email", type: "email", autocomplete: "email" }),
    submitButton("Enviar enlace"),
  );

  onSubmit(
    form,
    async () => {
      const { message } = await forgotPassword({ email: textValue(form, "email") });
      // Flow 1: the answer takes the place of the form.
      form.replaceChildren(notice("success", "Enlace enviado", message));
    },
    { checkFields: true },
  );

  mount(
    root,
    authPage({
      overline: "Recuperar contraseña",
      title: "¿Has olvidado tu contraseña?",
      subtitle: "Escribe el email de tu cuenta y te enviaremos un enlace para crear una nueva.",
      icon: "key",
      back: { href: "/iniciar-sesion", label: "Volver a iniciar sesión" },
      content: [form, rule, loginAlt("¿Te has acordado? ")],
    }),
  );
}

/** CU-05 · /restablecer-contrasena?token=… (the link of the email): choose the new password. */
export function renderResetPassword(root: HTMLElement): void {
  const token = queryParam("token");
  const askAgain = h("p", { class: "auth-card__alt" }, "¿El enlace ha caducado? ", h("a", { class: "link", href: "/recuperar-contrasena" }, "Pide uno nuevo"));

  // Without a token the form could only fail: say so and point to a new link.
  if (!token) {
    mount(
      root,
      authPage({
        overline: "Recuperar contraseña",
        title: "Este enlace no está completo",
        subtitle: "Ábrelo de nuevo desde el email o pide otro.",
        icon: "key",
        back: { href: "/iniciar-sesion", label: "Volver a iniciar sesión" },
        content: [h("a", { class: "button button--primary button--block", href: "/recuperar-contrasena" }, "Pedir un enlace nuevo")],
      }),
    );
    return;
  }

  const form = h(
    "form",
    { class: "form" },
    field({
      name: "password",
      label: "Contraseña nueva",
      type: "password",
      autocomplete: "new-password",
      hint: "Al menos 12 caracteres. Puedes usar una frase fácil de recordar.",
    }),
    submitButton("Guardar contraseña", "Guardando…"),
  );

  onSubmit(
    form,
    async () => {
      const { message } = await resetPassword({ token, password: textValue(form, "password") });
      form.replaceChildren(
        notice("success", "Contraseña cambiada", message),
        h("a", { class: "button button--primary button--block", href: "/iniciar-sesion" }, "Ir a iniciar sesión"),
      );
      askAgain.remove();
    },
    { checkFields: true },
  );

  mount(
    root,
    authPage({
      overline: "Recuperar contraseña",
      title: "Elige una contraseña nueva",
      icon: "key",
      back: { href: "/iniciar-sesion", label: "Volver a iniciar sesión" },
      content: [form, askAgain],
    }),
  );
}
