// The one scaffold for a paged list with optional filters (payments, open stock, parties, products, vehicles).
// First page, then "Load more" with the server's cursor; every list looks and behaves the same.
import { h, clear } from "../core/dom.js";
import { S } from "../core/strings.js";
import { textField, selectField } from "./field.js";
import { pagedTable } from "./paged.js";
import { printButton, reportHead } from "./printbar.js";

/**
 * filters: [{kind: "text", name, label, hint?} | {kind: "select", name, label, options: [{value,label}]}]
 * fetchPage(cursor, values) must return {data: rows[], nextCursor}.
 * @param {{me: any, signal: AbortSignal, title: string, filters?: any[], columns: any[], emptyTitle: string,
 *   emptyHint: string, above?: HTMLElement|null, fetchPage: (cursor: string|null, values: Record<string,string>) => Promise<{data: any, nextCursor: string|null}>}} options
 * @returns {HTMLElement}
 */
export function listPage({ me, signal, title, filters = [], columns, emptyTitle, emptyHint, above = null, fetchPage }) {
  const fields = filters.map((f) => (f.kind === "select"
    ? { name: f.name, ...selectField({ id: `lp-${f.name}`, label: f.label, options: f.options, value: f.value }) }
    : { name: f.name, ...textField({ id: `lp-${f.name}`, label: f.label, placeholder: f.hint, maxlength: 60 }) }));
  const read = () => Object.fromEntries(fields.map((f) => [f.name, f.input.value.trim()]));
  let applied = read();

  const list = pagedTable({
    columns, caption: title, emptyTitle, emptyHint, signal,
    fetchPage: (cursor) => fetchPage(cursor, applied),
  });

  const form = fields.length === 0 ? null : h("form", { class: "card filters no-print", novalidate: "", on: { submit: (event) => { event.preventDefault(); apply(); } } },
    fields.map((f) => f.element),
    h("div", { class: "filters__actions" },
      h("button", { type: "submit", class: "btn btn--primary", text: S.filterApply }),
      h("button", { type: "button", class: "btn btn--secondary", text: S.filterClear, on: { click: onClear } })));

  function apply() {
    applied = read();
    list.reload();
  }

  function onClear() {
    for (const f of fields) f.input.value = f.input.options ? f.input.options[0].value : "";
    apply();
  }

  list.reload();
  return h("div", { class: "page" },
    reportHead(me, title),
    h("div", { class: "page-head no-print" }, h("h1", { text: title }), printButton()),
    form,
    above,
    h("section", { class: "card", "aria-label": title }, list.element));
}

/** Mount helper: clear, add the page, return the destroy function. */
export function mountPage(container, page) {
  clear(container);
  container.append(page);
  return () => clear(container);
}
