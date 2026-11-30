import { verifyEmail } from "../api/auth.js";
import { ApiError } from "../api/client.js";
import { authPage } from "../components/auth-layout.js";
import { notice } from "../components/notice.js";
import { h, mount, queryParam } from "../dom.js";

/** Flow 1: the title says what happened, not the name of the step. */
function page(title: string, content: Node[]): HTMLElement {
  return authPage({
    overline: "Verificar email",
    title,
    icon: "mail",
    back: { href: "/", label: "Volver a la web" },
    content,
  });
}

const loginButton = (): HTMLElement => h("a", { class: "button button--primary button--block", href: "/iniciar-sesion" }, "Ir a iniciar sesión");
const newLink = (): HTMLElement => h("a", { class: "button button--secondary button--block", href: "/revisa-tu-email" }, "Pedir un enlace nuevo");

/** CU-03 · /verificar-email?token=… (the link of the email). */
export async function renderVerifyEmail(root: HTMLElement): Promise<void> {
  const token = queryParam("token");
  // Without a token there is nothing to check: no "invalid data" message, just the way out.
  if (!token) {
    mount(
      root,
      page("Este enlace no funciona", [
        h("p", { class: "auth-card__subtitle" }, "Al enlace le falta una parte. Ábrelo de nuevo desde el email o pide otro."),
        newLink(),
      ]),
    );
    return;
  }

  mount(root, page("Comprobando el enlace…", []));
  try {
    const { message } = await verifyEmail({ token });
    mount(root, page("¡Email verificado!", [h("p", { class: "auth-card__subtitle" }, message), loginButton()]));
  } catch (error) {
    const message = error instanceof ApiError ? error.message : "Ha ocurrido un error inesperado.";
    // 409: the email was already verified, so logging in is the way forward.
    if (error instanceof ApiError && error.status === 409) {
      mount(root, page("Tu email ya está verificado", [h("p", { class: "auth-card__subtitle" }, message), loginButton()]));
      return;
    }
    mount(root, page("Este enlace no funciona", [notice("error", "No hemos podido verificar tu email", message), newLink()]));
  }
}
