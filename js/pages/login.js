// Sign-in: step 1 email + password, step 2 business + 4-digit PIN.
// The password is read from the input only when the form is sent and is never kept in a variable.
import { h, clear } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { S } from "../core/strings.js";
import * as auth from "../core/auth.js";
import { ApiError } from "../core/api.js";
import { alertDialog, messageForError } from "../core/dialog.js";
import { textField } from "../components/field.js";
import { auroraLayer, brandLogo } from "../components/brand.js";

/**
 * @param {HTMLElement} container
 * @param {{signal: AbortSignal, onSignedIn: () => void}} ctx
 * @returns {() => void} destroy
 */
export function mount(container, ctx) {
  let step = 1;
  let email = "";
  /** @type {import("../core/auth.js").BusinessChoice[]} */
  let businesses = [];
  let busy = false;

  document.title = `${S.loginTitle} - ${S.appName}`;
  render();

  function render() {
    const card = step === 1 ? stepCredentials() : stepPin();
    clear(container);
    container.append(
      h("div", { class: "login" },
        brandPanel(),
        h("div", { class: "login__panel" }, card),
      ),
    );
    const first = container.querySelector("input");
    if (first) first.focus();
  }

  function brandPanel() {
    const point = (iconName, text) => h("li", { class: "login__point" },
      h("span", { class: "login__point-icon" }, icon(iconName, 18)),
      h("span", { text }),
    );
    return h("section", { class: "login__brand brand-surface", "aria-label": S.appName },
      auroraLayer(),
      h("div", { class: "login__logo brand-lockup" },
        brandLogo("lg"),
        h("span", { text: S.appName }),
      ),
      h("div", { class: "login__pitch" },
        h("h1", {}, h("span", { class: "login__line", text: S.loginPitchLine1 }), h("span", { class: "login__line", text: S.loginPitchLine2 })),
        h("p", { text: S.loginPitchText }),
        h("ul", { class: "login__points" },
          point("eye", S.loginPointReadOnly),
          point("lock", S.loginPointSecure),
          point("chart", S.loginPointSame),
        ),
      ),
      h("p", { class: "login__legal", text: S.loginLegal }),
    );
  }

  function stepsBar() {
    return h("div", { class: "login__steps", role: "img", "aria-label": S.stepOf(step, 2) },
      h("span", { class: "login__step is-done" }),
      h("span", { class: step === 2 ? "login__step is-done" : "login__step" }),
    );
  }

  function note() {
    return h("p", { class: "login__note" }, icon("shield", 16), h("span", { text: S.loginNote }));
  }

  function stepCredentials() {
    const emailField = textField({ id: "email", label: S.loginEmail, placeholder: S.loginEmailHint, type: "email", autocomplete: "username", inputmode: "email" });
    const passwordField = textField({ id: "password", label: S.loginPassword, placeholder: S.loginPasswordHint, type: "password", autocomplete: "current-password", toggleSecret: true });
    emailField.input.value = email;
    const submit = h("button", { type: "submit", class: "btn btn--primary btn--block", text: S.loginContinue });

    const form = h("form", { class: "login__form", novalidate: true }, emailField.element, passwordField.element, submit);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (busy) return;
      const typedEmail = emailField.input.value.trim();
      const typedPassword = passwordField.input.value;
      if (!typedEmail) { await alertDialog(S.errorEmailNeeded); emailField.input.focus(); return; }
      if (!typedPassword) { await alertDialog(S.errorPasswordNeeded); passwordField.input.focus(); return; }

      setBusy(submit, true);
      try {
        businesses = await auth.login(typedEmail, typedPassword, ctx.signal);
        email = typedEmail;
        if (businesses.length === 0) {
          await alertDialog(S.errorForbidden);
          return;
        }
        step = 2;
        render();
      } catch (error) {
        if (isAborted(error)) return;
        passwordField.input.value = "";
        await alertDialog(error instanceof ApiError && error.kind === "auth" ? S.errorLogin : messageForError(error));
        passwordField.input.focus();
      } finally {
        setBusy(submit, false);
      }
    });

    return h("div", { class: "card login__card" },
      h("div", { class: "login__head" }, h("h2", { text: S.loginTitle }), h("p", { text: S.loginSubtitle })),
      stepsBar(),
      form,
      note(),
    );
  }

  function stepPin() {
    const pinField = textField({
      id: "pin", label: S.pinLabel, placeholder: S.pinHint, type: "password", autocomplete: "off", inputmode: "numeric",
      maxlength: 4, className: "pin-input",
    });
    pinField.input.addEventListener("input", () => {
      pinField.input.value = pinField.input.value.replace(/\D/g, "").slice(0, 4);
    });

    const options = businesses.map((business, index) => {
      const radio = h("input", { type: "radio", name: "business", value: business.id, checked: index === 0 });
      return h("label", { class: "biz-option" }, radio, h("span", { text: business.name }));
    });
    const picker = h("fieldset", { class: "field" },
      h("legend", { class: "field__label", text: S.pinChooseBusiness }),
      h("div", { class: "biz-list" }, options),
    );

    const submit = h("button", { type: "submit", class: "btn btn--primary btn--block", text: S.pinSignIn });
    const back = h("button", { type: "button", class: "btn btn--ghost btn--block", text: S.pinBack });
    back.addEventListener("click", () => {
      if (busy) return;
      step = 1;
      businesses = [];
      render();
    });

    const form = h("form", { class: "login__form", novalidate: true },
      businesses.length > 1 ? picker : null,
      pinField.element,
      h("div", { class: "login__actions" }, submit, back),
    );
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (busy) return;
      const chosen = form.querySelector('input[name="business"]:checked');
      const businessId = businesses.length === 1 ? businesses[0].id : chosen?.value;
      if (!businessId) { await alertDialog(S.errorPickBusiness); return; }
      const pin = pinField.input.value;
      if (!/^\d{4}$/.test(pin)) { await alertDialog(S.errorPinFormat); pinField.input.focus(); return; }

      setBusy(submit, true);
      try {
        await auth.verifyPin(businessId, pin, ctx.signal);
        pinField.input.value = "";
        ctx.onSignedIn();
      } catch (error) {
        if (isAborted(error)) return;
        pinField.input.value = "";
        const spent = error instanceof ApiError && ["auth", "locked", "pin_not_set", "forbidden", "blocked", "owner_only"].includes(error.kind);
        await alertDialog(error instanceof ApiError && error.kind === "auth" ? S.errorPin : messageForError(error));
        if (spent) {
          // The server spends the password step on every PIN attempt, so the next try starts again from step 1.
          step = 1;
          businesses = [];
          render();
          return;
        }
        pinField.input.focus();
      } finally {
        setBusy(submit, false);
      }
    });

    return h("div", { class: "card login__card" },
      h("div", { class: "login__head" },
        h("h2", { text: S.pinTitle }),
        h("p", { text: businesses.length === 1 ? businesses[0].name : S.pinSubtitle }),
      ),
      stepsBar(),
      form,
      note(),
    );
  }

  function setBusy(button, value) {
    busy = value;
    button.disabled = value;
    button.classList.toggle("is-busy", value);
  }

  function isAborted(error) {
    return error instanceof ApiError && error.kind === "aborted";
  }

  return () => clear(container);
}
