// A table whose rows can open into child rows (vehicle > farmer > item). Same look as dataTable.
// A row is {cells..., children?: row[], isTotal?: boolean}. Cells are built from text only, like dataTable.
import { h } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { S } from "../core/strings.js";

/**
 * @param {{columns: {key: string, label: string, numeric?: boolean, strong?: boolean, render: (row: any) => Node|string|number}[],
 *   rows: any[], caption: string, emptyTitle: string, emptyHint: string}} options
 * @returns {HTMLElement}
 */
export function expandTable({ columns, rows, caption, emptyTitle, emptyHint }) {
  if (rows.length === 0) {
    return h("div", { class: "state" },
      h("span", { class: "state__icon" }, icon("inbox", 40)),
      h("h3", { text: emptyTitle }),
      h("p", { text: emptyHint }));
  }
  const body = h("tbody", {});

  /** @param {any} row @param {number} level @param {HTMLElement|null} parentRow */
  function addRow(row, level, parentRow) {
    const hasChildren = Array.isArray(row.children) && row.children.length > 0;
    const tr = h("tr", { class: [level > 0 ? `tree-l${level}` : "", row.isTotal ? "is-total" : ""].join(" ").trim(), hidden: parentRow ? "" : false });
    const kids = [];
    columns.forEach((column, index) => {
      const content = column.render(row);
      let first = null;
      if (index === 0 && hasChildren) {
        const button = h("button", { type: "button", class: "tree-toggle no-print", "aria-expanded": "false", "aria-label": S.treeOpenLabel });
        button.textContent = S.treeOpenSymbol;
        button.addEventListener("click", () => setOpen(button, tr, kids, button.getAttribute("aria-expanded") !== "true"));
        first = button;
        tr.toggleButton = button;
      }
      tr.append(h("td", { class: [column.numeric ? "is-num" : "", column.strong || (index === 0 && hasChildren) ? "table__strong" : ""].join(" ").trim() },
        first, content));
    });
    body.append(tr);
    if (hasChildren) {
      row.children.forEach((child) => kids.push(addRow(child, level + 1, tr)));
    }
    tr.treeKids = kids;
    return tr;
  }

  function setOpen(button, tr, kids, open) {
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? S.treeCloseLabel : S.treeOpenLabel);
    button.textContent = open ? S.treeCloseSymbol : S.treeOpenSymbol;
    for (const kid of kids) {
      if (open) {
        kid.removeAttribute("hidden");
      } else {
        kid.setAttribute("hidden", "");
        // closing a parent closes everything under it
        if (kid.toggleButton) setOpen(kid.toggleButton, kid, kid.treeKids, false);
      }
    }
  }

  rows.forEach((row) => addRow(row, 0, null));

  const head = h("tr", {}, columns.map((column) => h("th", { scope: "col", class: column.numeric ? "is-num" : "", text: column.label })));
  const openAll = h("button", { type: "button", class: "btn btn--secondary no-print", text: S.treeOpenAll });
  const closeAll = h("button", { type: "button", class: "btn btn--secondary no-print", text: S.treeCloseAll });
  const topRows = () => [...body.children].filter((tr) => !tr.classList.contains("tree-l1") && !tr.classList.contains("tree-l2"));
  openAll.addEventListener("click", () => {
    const walk = (tr) => { if (tr.toggleButton) { setOpen(tr.toggleButton, tr, tr.treeKids, true); tr.treeKids.forEach(walk); } };
    topRows().forEach(walk);
  });
  closeAll.addEventListener("click", () => topRows().forEach((tr) => { if (tr.toggleButton) setOpen(tr.toggleButton, tr, tr.treeKids, false); }));

  const anyChildren = rows.some((row) => Array.isArray(row.children) && row.children.length > 0);
  return h("div", {},
    anyChildren ? h("div", { class: "toolbar no-print tree-tools" }, openAll, closeAll) : null,
    h("div", { class: "table-wrap", role: "region", "aria-label": caption, tabindex: "0" },
      h("table", { class: "table" },
        h("caption", { class: "visually-hidden", text: caption }),
        h("thead", {}, head), body)));
}
