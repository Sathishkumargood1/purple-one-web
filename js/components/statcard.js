// A summary card with a loading skeleton. Call setValue() when the number arrives.
import { h } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { formatMoney } from "../core/format.js";
import { S } from "../core/strings.js";

/**
 * @param {{label: string, hint: string, iconName: string, tone?: "positive"|"negative"|""}} options
 * @returns {{element: HTMLElement, setPaise: (paise: number|null) => void}}
 */
export function statCard({ label, hint, iconName, tone = "" }) {
  const value = h("p", { class: "stat__value", "aria-live": "polite" },
    h("span", { class: "skeleton skeleton--value" }));

  const element = h("section", { class: `card stat${tone ? ` stat--${tone}` : ""}`, "aria-busy": "true" },
    h("div", { class: "stat__top" },
      h("span", { text: label }),
      h("span", { class: "stat__icon" }, icon(iconName, 20)),
    ),
    value,
    h("p", { class: "stat__hint", text: hint }),
  );

  return {
    element,
    setPaise(paise) {
      value.textContent = Number.isSafeInteger(paise) ? formatMoney(paise) : S.noValue;
      element.removeAttribute("aria-busy");
    },
  };
}
