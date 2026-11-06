// Shown for a link that does not match any screen.
import { h, clear } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { S } from "../core/strings.js";

/** @param {HTMLElement} container @returns {() => void} destroy */
export function mount(container) {
  clear(container);
  container.append(
    h("div", { class: "page" },
      h("div", { class: "card state" },
        h("span", { class: "state__icon" }, icon("alert", 40)),
        h("h1", { text: S.notFoundTitle }),
        h("p", { text: S.notFoundText }),
        h("a", { class: "btn btn--primary", href: "#/dashboard", text: S.notFoundBack }),
      ),
    ),
  );
  return () => clear(container);
}
