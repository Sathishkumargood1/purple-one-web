// The one list component. Every table in the viewer is built here, so lists look and behave the same.
// Cells are built from text only; a column's render() must return a Node or plain text, never markup.
import { h } from "../core/dom.js";
import { icon } from "../core/icons.js";

/**
 * @typedef {{key: string, label: string, numeric?: boolean, strong?: boolean,
 *   render: (row: any) => Node|string|number}} Column
 */

/**
 * @param {{columns: Column[], rows: any[], caption: string, emptyTitle: string, emptyHint: string}} options
 * @returns {HTMLElement}
 */
export function dataTable({ columns, rows, caption, emptyTitle, emptyHint }) {
  if (rows.length === 0) {
    return h("div", { class: "state" },
      h("span", { class: "state__icon" }, icon("inbox", 40)),
      h("h3", { text: emptyTitle }),
      h("p", { text: emptyHint }),
    );
  }

  const head = h("tr", {}, columns.map((column) =>
    h("th", { scope: "col", class: column.numeric ? "is-num" : "", text: column.label })));

  const body = rows.map((row) =>
    h("tr", {}, columns.map((column) =>
      h("td", { class: [column.numeric ? "is-num" : "", column.strong ? "table__strong" : ""].join(" ").trim() },
        column.render(row)))));

  return h("div", { class: "table-wrap", role: "region", "aria-label": caption, tabindex: "0" },
    h("table", { class: "table" },
      h("caption", { class: "visually-hidden", text: caption }),
      h("thead", {}, head),
      h("tbody", {}, body),
    ),
  );
}
