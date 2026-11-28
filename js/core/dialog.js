// Pop-up dialogs (native <dialog>). Errors and warnings always use these, never toasts.
import { h, clear } from "./dom.js";
import { icon } from "./icons.js";
import { S } from "./strings.js";
import { ApiError } from "./api.js";

/**
 * @typedef {{label: string, value: string, primary?: boolean}} DialogAction
 * @typedef {{result: Promise<string>, close: (value?: string) => void}} DialogHandle
 */

/**
 * Show a modal dialog. Resolves with the value of the chosen action ("dismiss" for Escape).
 * @param {{title: string, message: string, actions: DialogAction[], tone?: "error"|"info"}} options
 * @returns {DialogHandle}
 */
let dialogCounter = 0;

export function showDialog({ title, message, actions, tone = "info" }) {
  dialogCounter += 1;
  const titleId = `dialog-title-${dialogCounter}`;
  const messageId = `dialog-message-${dialogCounter}`;
  const dialog = h("dialog", { class: "dialog", "aria-labelledby": titleId, "aria-describedby": messageId });
  let resolveResult;
  const result = new Promise((resolve) => { resolveResult = resolve; });
  let chosen = "dismiss";

  const close = (value = "dismiss") => {
    chosen = value;
    if (dialog.open) dialog.close();
  };

  dialog.append(
    h("div", { class: "dialog__body" },
      h("span", { class: tone === "error" ? "dialog__icon" : "dialog__icon dialog__icon--info" },
        icon(tone === "error" ? "alert" : "shield", 28)),
      h("h2", { class: "dialog__title", id: titleId, text: title }),
      h("p", { class: "dialog__message", id: messageId, text: message }),
    ),
    h("div", { class: "dialog__actions" },
      actions.map((action) => h("button", {
        type: "button",
        class: action.primary ? "btn btn--primary" : "btn btn--secondary",
        text: action.label,
        on: { click: () => close(action.value) },
      })),
    ),
  );

  dialog.addEventListener("close", () => {
    clear(dialog);
    dialog.remove();
    resolveResult(chosen);
  });

  document.body.append(dialog);
  dialog.showModal();
  return { result, close };
}

/** One-button dialog for an error or a notice. */
export function alertDialog(message, { title = S.errorTitle, tone = "error", buttonLabel = S.dialogOk } = {}) {
  return showDialog({ title, message, tone, actions: [{ label: buttonLabel, value: "ok", primary: true }] }).result;
}

/** Plain-words message for a failed call (never a code, status number or server text). */
export function messageForError(error, fallback = S.errorServer) {
  const kind = error instanceof ApiError ? error.kind : "server";
  switch (kind) {
    case "network": return S.errorNetwork;
    case "rate": return S.errorRate;
    case "locked": return S.errorLocked;
    case "forbidden": return S.errorForbidden;
    case "owner_only": return S.errorOwnerOnly;
    case "pin_not_set": return S.errorPinNotSet;
    case "must_reset": return S.errorMustReset;
    case "blocked": return S.errorBlocked;
    case "plan": return S.errorPlan;
    case "invalid": return S.errorInvalid;
    case "config": return S.errorConfig;
    default: return fallback;
  }
}

/**
 * A failed load: say why in plain words and offer Try again. Resolves true when the person chose Try again.
 * @param {unknown} error
 * @returns {Promise<boolean>}
 */
export async function askRetry(error) {
  const choice = await showDialog({
    title: S.retryTitle,
    message: messageForError(error),
    tone: "error",
    actions: [
      { label: S.dialogCancel, value: "cancel" },
      { label: S.dialogTryAgain, value: "retry", primary: true },
    ],
  }).result;
  return choice === "retry";
}
