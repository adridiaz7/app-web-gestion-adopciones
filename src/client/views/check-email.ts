import { resendVerification } from "../api/auth.js";
import { getRules } from "../api/rules.js";
import { authPage } from "../components/auth-layout.js";
import { illustrationArt } from "../components/empty-state.js";
import { field, onSubmit, submitButton, textValue } from "../components/form.js";
import { notice } from "../components/notice.js";
import { h, mount } from "../dom.js";

type PendingRole = "ADOPTER" | "SHELTER";
interface Pending {
  email: string;
  role: PendingRole;
}

const KEY = "lagun.pendingEmail";

/**
 * Email just used to sign up, and its role. Kept in sessionStorage (it survives a reload of this tab,
 * and dies with it), never in the address, as it is personal data.
 */
export function setPendingEmail(email: string, role: PendingRole): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ email: email.trim(), role }));
  } catch {
    // Without storage the page simply asks for the email.
  }
}

function pendingEmail(): Pending | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (value && typeof value === "object" && "email" in value && "role" in value) {
      const { email, role } = value as Pending;
      if (typeof email === "string" && email && (role === "ADOPTER" || role === "SHELTER")) return { email, role };
    }
  } catch {
    // Unreadable: treated as no pending email.
  }
  return null;
}

/** The resend form; its answer replaces it. */
function resendForm(email: string, label: string): HTMLFormElement {
  const form = h(
    "form",
    { class: "form" },
    field({ name: "email", label: "Email de tu cuenta", type: "email", autocomplete: "email", value: email }),
    submitButton(label),
  );
  onSubmit(
    form,
    async () => {
      const { message } = await resendVerification({ email: textValue(form, "email") });
      form.replaceChildren(notice("success", "Enlace enviado", message));
    },
    { checkFields: true },
  );
  return form;
}

const loginAlt = (text: string): HTMLElement =>
  h("p", { class: "auth-card__alt" }, text, h("a", { class: "link", href: "/iniciar-sesion" }, "Iniciar sesión"));

/** RN-177, RN-180 with the configured figures (T-61); without them, the same text without numbers. */
async function deadlinesText(): Promise<string> {
  const rules = await getRules().catch(() => null);
  return rules
    ? `El enlace vale ${String(rules.emailVerificationValidityHours)} horas. Puedes pedir otro cada ${String(rules.verificationResendWaitMinutes)} minutos.`
    : "El enlace caduca pasado un tiempo; entonces puedes pedir otro.";
}

/** /revisa-tu-email: after signing up, and to ask for a new verification link (CU-03, RN-180). */
export async function renderCheckEmail(root: HTMLElement): Promise<void> {
  const pending = pendingEmail();
  const deadlines = h("p", { class: "form__note" }, await deadlinesText());

  // Without a sign-up in this tab there is nothing "already sent": the page asks for a new link.
  if (!pending) {
    mount(
      root,
      authPage({
        overline: "Verificar email",
        title: "Pide un enlace nuevo",
        subtitle: "Escribe el email de tu cuenta y te enviaremos otro enlace para verificarla.",
        icon: "mail",
        back: { href: "/iniciar-sesion", label: "Volver a iniciar sesión" },
        content: [resendForm("", "Enviar enlace nuevo"), deadlines, loginAlt("¿Ya la verificaste? ")],
      }),
    );
    return;
  }

  const steps = [
    "Abre el email que te hemos enviado.",
    "Pulsa el enlace para activar tu cuenta.",
    "Inicia sesión.",
    // RN-22: a shelter waits for the CIF check before adopters can see it.
    ...(pending.role === "SHELTER"
      ? ["Comprobaremos tu CIF. Mientras tanto puedes crear fichas y turnos, que no serán visibles hasta la validación. Te avisaremos."]
      : []),
  ];

  mount(
    root,
    authPage({
      overline: "Último paso",
      title: "Revisa tu email",
      documentTitle: "Revisa tu email",
      back: { href: "/", label: "Volver a la web" },
      content: [
        h("div", { class: "check-email__art" }, illustrationArt("mail")),
        h("p", { class: "auth-card__subtitle" }, "Te hemos enviado un enlace de verificación a"),
        h("p", { class: "email-pill" }, pending.email),
        h("ol", { class: "steps" }, ...steps.map((step) => h("li", {}, step))),
        h(
          "section",
          { class: "check-email__help", "aria-labelledby": "check-email-help" },
          h("h2", { class: "check-email__help-title", id: "check-email-help" }, "¿No lo encuentras?"),
          h("p", { class: "muted" }, "Revisa la carpeta de spam. Si el enlace ha caducado o no te llega, pide uno nuevo."),
          resendForm(pending.email, "Reenviar el enlace"),
          deadlines,
        ),
        loginAlt("¿Ya la has verificado? "),
      ],
    }),
  );
}
