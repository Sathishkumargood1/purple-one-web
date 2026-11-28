// Labelled text input, with an optional show/hide button for secrets.
import { h } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { S } from "../core/strings.js";

/**
 * @param {{id: string, label: string, type?: string, autocomplete?: string, inputmode?: string,
 *   maxlength?: number, name?: string, hint?: string, placeholder?: string, className?: string, toggleSecret?: boolean}} options
 * @returns {{element: HTMLElement, input: HTMLInputElement}}
 */
export function textField({ id, label, type = "text", autocomplete, inputmode, maxlength, name, hint, placeholder, className, toggleSecret = false }) {
  const input = h("input", {
    id,
    name: name || id,
    type,
    autocomplete,
    inputmode,
    maxlength,
    placeholder,
    class: ["field__input", toggleSecret ? "field__input--with-action" : "", className || ""].join(" ").trim(),
    autocapitalize: "off",
    spellcheck: "false",
  });

  const control = h("div", { class: "field__control" }, input);

  if (toggleSecret) {
    const toggle = h("button", {
      type: "button",
      class: "field__action",
      "aria-label": S.loginShow,
      "aria-pressed": "false",
    }, icon("eye", 20));
    toggle.addEventListener("click", () => {
      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      toggle.setAttribute("aria-pressed", String(!showing));
      toggle.setAttribute("aria-label", showing ? S.loginShow : S.loginHide);
      toggle.replaceChildren(icon(showing ? "eye" : "eyeOff", 20));
    });
    control.append(toggle);
  }

  const element = h("div", { class: "field" },
    h("label", { class: "field__label", for: id, text: label }),
    control,
    hint ? h("p", { class: "field__hint", text: hint }) : null,
  );
  return { element, input };
}

/**
 * Labelled drop-down. options = [{value, label}]; the first one is selected at the start.
 * @param {{id: string, label: string, options: {value: string, label: string}[], value?: string}} options
 * @returns {{element: HTMLElement, input: HTMLSelectElement}}
 */
export function selectField({ id, label, options, value = "" }) {
  const input = h("select", { id, name: id, class: "field__input" },
    options.map((option) => h("option", { value: option.value, text: option.label })));
  input.value = options.some((option) => option.value === value) ? value : options[0].value;
  const element = h("div", { class: "field" },
    h("label", { class: "field__label", for: id, text: label }),
    h("div", { class: "field__control" }, input),
  );
  return { element, input };
}

/**
 * Labelled date input (yyyy-mm-dd). An empty value means no date.
 * @param {{id: string, label: string, value?: string}} options
 * @returns {{element: HTMLElement, input: HTMLInputElement}}
 */
export function dateField({ id, label, value = "" }) {
  const input = h("input", { id, name: id, type: "date", class: "field__input" });
  input.value = value;
  const element = h("div", { class: "field" },
    h("label", { class: "field__label", for: id, text: label }),
    h("div", { class: "field__control" }, input),
  );
  return { element, input };
}
