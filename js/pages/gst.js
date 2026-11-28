// GST summary for a range of days: sales (outward) and purchases (inward). View only, printable.
// The server only sends the summary here; the filing files stay in the Purple One app.
import { h, clear } from "../core/dom.js";
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { alertDialog } from "../core/dialog.js";
import { loadOrAsk } from "../core/load.js";
import { formatCount, formatDay, formatMoney, formatRateBp, isIsoDay, isoDay } from "../core/format.js";
import { dateField } from "../components/field.js";
import { dataTable } from "../components/datatable.js";
import { printButton, reportHead } from "../components/printbar.js";

function monthStart() {
  const now = new Date();
  return isoDay(new Date(now.getFullYear(), now.getMonth(), 1));
}

/**
 * @param {HTMLElement} container
 * @param {{me: any, signal: AbortSignal, query: URLSearchParams}} ctx
 * @returns {() => void} destroy
 */
export function mount(container, ctx) {
  const { me, signal, query } = ctx;
  const from = dateField({ id: "gst-from", label: S.filterFrom, value: isIsoDay(query.get("from")) ? query.get("from") : monthStart() });
  const to = dateField({ id: "gst-to", label: S.filterTo, value: isIsoDay(query.get("to")) ? query.get("to") : isoDay() });
  const body = h("div", { class: "page-body" });
  const printHead = h("div", {});
  let generation = 0;

  const form = h("form", { class: "card filters no-print", novalidate: "", on: { submit: onSubmit } },
    from.element, to.element,
    h("div", { class: "filters__actions" }, h("button", { type: "submit", class: "btn btn--primary", text: S.filterApply })));

  clear(container);
  container.append(h("div", { class: "page" },
    printHead,
    h("div", { class: "page-head no-print" }, h("h1", { text: S.gstTitle }), printButton()),
    form, body));
  load();
  return () => clear(container);

  async function onSubmit(event) {
    event.preventDefault();
    if (from.input.value && to.input.value && from.input.value > to.input.value) {
      await alertDialog(S.filterDateOrder, { title: S.errorTitle });
      return;
    }
    load();
  }

  async function load() {
    const mine = ++generation;
    const start = isIsoDay(from.input.value) ? from.input.value : monthStart();
    const end = isIsoDay(to.input.value) ? to.input.value : isoDay();
    clear(body);
    body.append(h("div", { class: "state", "aria-hidden": "true" }, [1, 2, 3].map(() => h("span", { class: "skeleton skeleton--row" }))));
    const result = await loadOrAsk(() => api.get("/api/v2/enterprise/mandi/gst/summary", {
      signal, query: { fromDate: start, toDate: end },
    }), signal);
    if (!result || mine !== generation || signal.aborted) return;
    clear(printHead);
    printHead.append(reportHead(me, S.gstTitle, S.statementPeriod(formatDay(start), formatDay(end))));
    clear(body);
    body.append(section(S.gstOutward, result.data?.outward), section(S.gstInward, result.data?.inward));
  }
}

function stat(name, text) {
  return h("div", {}, h("p", { class: "kv__label", text: name }), h("p", { class: "kv__value", text }));
}

const taxOf = (row) => (Number.isSafeInteger(row?.taxPaise) ? row.taxPaise : 0);

function section(title, data) {
  const totals = data?.totals || {};
  const byRate = Array.isArray(data?.byRate) ? data.byRate : [];
  const byHsn = Array.isArray(data?.byHsn) ? data.byHsn : [];
  const empty = !data || (data.invoiceCount === 0 && data.noteCount === 0);
  const rateColumns = [
    { key: "label", label: S.gstColRate, strong: true, render: (row) => `${row.label || S.noValue} ${Number.isSafeInteger(row.rateBp) ? formatRateBp(row.rateBp) : S.gstNoRate}` },
    { key: "lines", label: S.gstColLines, numeric: true, render: (row) => formatCount(row.lines) },
    { key: "taxablePaise", label: S.gstTaxable, numeric: true, render: (row) => formatMoney(row.taxablePaise) },
    { key: "taxPaise", label: S.gstColTax, numeric: true, strong: true, render: (row) => formatMoney(taxOf(row)) },
  ];
  return h("section", { class: "card", "aria-label": title },
    h("div", { class: "card__head" }, h("h2", { text: title })),
    h("div", { class: "kv" },
      stat(S.gstInvoices, formatCount(data?.invoiceCount)), stat(S.gstNotes, formatCount(data?.noteCount)),
      stat(S.gstValue, formatMoney(data?.valuePaise)), stat(S.gstTaxable, formatMoney(totals.taxablePaise)),
      stat(S.gstTaxTotal, formatMoney(taxOf(totals))),
      stat(S.gstUntaxed, `${formatCount(data?.untaxedCount)} / ${formatMoney(data?.untaxedValuePaise)}`)),
    empty ? h("p", { class: "note-line", text: S.gstEmpty }) : null,
    empty ? null : h("div", { class: "card__head" }, h("h3", { text: S.gstByRate })),
    empty ? null : dataTable({ caption: S.gstByRate, emptyTitle: S.gstEmpty, emptyHint: S.gstEmptyHint, rows: byRate, columns: rateColumns }),
    empty || byHsn.length === 0 ? null : h("div", { class: "card__head" }, h("h3", { text: S.gstByHsn })),
    empty || byHsn.length === 0 ? null : dataTable({
      caption: S.gstByHsn, emptyTitle: S.gstEmpty, emptyHint: S.gstEmptyHint, rows: byHsn,
      columns: [{ key: "hsnSac", label: S.gstColHsn, strong: true, render: (row) => row.hsnSac || S.noValue }, ...rateColumns],
    }));
}
