// Print button and the heading that appears only on paper (the screen already shows the page title).
import { h } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { S } from "../core/strings.js";
import { formatDate } from "../core/format.js";

/** @returns {HTMLButtonElement} a button that opens the browser's print dialog for the current page */
export function printButton() {
  return h("button", { type: "button", class: "btn btn--primary no-print", on: { click: () => window.print() } },
    icon("receipt", 18), h("span", { text: S.billPrint }));
}

/**
 * Heading shown only when printing a report.
 * @param {{businessName: string}} me
 * @param {string} title
 * @param {string} [subtitle]
 */
export function reportHead(me, title, subtitle = "") {
  return h("div", { class: "report-head" },
    h("h1", { text: me.businessName }),
    h("h2", { text: title }),
    subtitle ? h("p", { text: subtitle }) : null,
    h("p", { text: `${S.printedOn(formatDate(new Date()))} - ${S.printedFromWeb}` }),
  );
}
