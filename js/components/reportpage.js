// The one scaffold for a report that is read in a single request (a day, a period or an "as of" date).
// It builds the filter form, the heading that only prints, the loading state and the retry rule, so every report
// behaves the same. A report page only says what to ask for and how to draw the answer.
import { h, clear } from "../core/dom.js";
import { S } from "../core/strings.js";
import { alertDialog } from "../core/dialog.js";
import { loadOrAsk } from "../core/load.js";
import { formatDay, isIsoDay, isoDay } from "../core/format.js";
import { dateField } from "./field.js";
import { printButton, reportHead } from "./printbar.js";

/** First day of this month as "yyyy-mm-dd". */
export function monthStart() {
  const now = new Date();
  return isoDay(new Date(now.getFullYear(), now.getMonth(), 1));
}

/**
 * mode "range" = From and To dates; "day" or "asof" = one date; "none" = no dates.
 * filters = extra drop-downs or text fields ({element, input}) shown in the form; run() reads their values.
 * @param {{me: any, signal: AbortSignal, query: URLSearchParams, title: string, mode: "range"|"day"|"asof"|"none", filters?: {element: HTMLElement, input: HTMLInputElement|HTMLSelectElement}[],
 *   run: (params: {from: string, to: string, day: string}) => Promise<any>,
 *   draw: (data: any, params: {from: string, to: string, day: string}) => (Node|null)[]}} options
 * @returns {HTMLElement}
 */
export function reportPage({ me, signal, query, title, mode, run, draw, filters = [] }) {
  const pick = (name, fallback) => (isIsoDay(query.get(name)) ? query.get(name) : fallback);
  const from = mode === "range" ? dateField({ id: "rp-from", label: S.filterFrom, value: pick("from", monthStart()) }) : null;
  const to = mode === "range" ? dateField({ id: "rp-to", label: S.filterTo, value: pick("to", isoDay()) }) : null;
  const one = mode === "day" || mode === "asof"
    ? dateField({ id: "rp-day", label: mode === "day" ? S.cashDate : S.filterAsOf, value: pick("date", isoDay()) })
    : null;
  const body = h("div", { class: "page-body" });
  const printHead = h("div", {});
  let generation = 0;

  const form = mode === "none" && filters.length === 0 ? null : h("form", { class: "card filters no-print", novalidate: "", on: { submit: onSubmit } },
    from?.element, to?.element, one?.element, filters.map((f) => f.element),
    h("div", { class: "filters__actions" }, h("button", { type: "submit", class: "btn btn--primary", text: S.filterApply })));

  const page = h("div", { class: "page" },
    printHead,
    h("div", { class: "page-head no-print" }, h("h1", { text: title }), printButton()),
    form, body);
  load();
  return page;

  function params() {
    return {
      from: isIsoDay(from?.input.value) ? from.input.value : monthStart(),
      to: isIsoDay(to?.input.value) ? to.input.value : isoDay(),
      day: isIsoDay(one?.input.value) ? one.input.value : isoDay(),
    };
  }

  function periodText(p) {
    if (mode === "range") return S.statementPeriod(formatDay(p.from), formatDay(p.to));
    if (mode === "none") return "";
    return formatDay(p.day);
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (mode === "range" && from.input.value && to.input.value && from.input.value > to.input.value) {
      await alertDialog(S.filterDateOrder, { title: S.errorTitle });
      return;
    }
    load();
  }

  async function load() {
    const mine = ++generation;
    const p = params();
    clear(body);
    body.append(h("div", { class: "state", "aria-hidden": "true" },
      [1, 2, 3].map(() => h("span", { class: "skeleton skeleton--row" }))));
    const data = await loadOrAsk(() => run(p), signal);
    if (mine !== generation || signal.aborted) return;
    if (data === null) {   // the person gave up on the retry dialog: no endless loading rows, and nothing old to print
      clear(body);
      clear(printHead);
      return;
    }
    clear(printHead);
    printHead.append(reportHead(me, title, periodText(p)));
    clear(body);
    body.append(...draw(data, p).filter(Boolean));
  }
}

/** Small "label over value" block used in the figure rows of the reports. */
export function figure(name, text) {
  return h("div", {}, h("p", { class: "kv__label", text: name }), h("p", { class: "kv__value", text }));
}

/** A card with a heading and any content. */
export function card(heading, ...content) {
  return h("section", { class: "card", "aria-label": heading },
    heading ? h("div", { class: "card__head" }, h("h2", { text: heading })) : null, ...content);
}
