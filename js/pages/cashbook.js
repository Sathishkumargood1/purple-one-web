// Cash book of one day (cash or bank) and the expenses of that day. View only, printable.
// A day is one request, so there is no cursor; the server marks a very long day as truncated and we say so.
import { h, clear } from "../core/dom.js";
import { S, label } from "../core/strings.js";
import * as api from "../core/api.js";
import { loadOrAsk } from "../core/load.js";
import { formatDay, formatMoney, formatTime, isIsoDay, isoDay } from "../core/format.js";
import { dateField, selectField } from "../components/field.js";
import { dataTable } from "../components/datatable.js";
import { printButton, reportHead } from "../components/printbar.js";

/**
 * @param {HTMLElement} container
 * @param {{me: any, signal: AbortSignal, query: URLSearchParams}} ctx
 * @returns {() => void} destroy
 */
export function mount(container, ctx) {
  const { me, signal, query } = ctx;
  const day = dateField({ id: "cash-day", label: S.cashDate, value: isIsoDay(query.get("date")) ? query.get("date") : isoDay() });
  const book = selectField({
    id: "cash-book", label: S.cashBookLabel,
    options: [{ value: "CASH", label: S.cashBookCash }, { value: "BANK", label: S.cashBookBank }],
    value: query.get("book") === "BANK" ? "BANK" : "CASH",
  });
  const body = h("div", { class: "page-body" });
  const printHead = h("div", {});
  let generation = 0;

  const form = h("form", { class: "card filters no-print", novalidate: "", on: { submit: (event) => { event.preventDefault(); load(); } } },
    day.element, book.element,
    h("div", { class: "filters__actions" }, h("button", { type: "submit", class: "btn btn--primary", text: S.filterApply })));

  clear(container);
  container.append(h("div", { class: "page" },
    printHead,
    h("div", { class: "page-head no-print" }, h("h1", { text: S.cashTitle }), printButton()),
    form, body));
  load();
  return () => clear(container);

  async function load() {
    const mine = ++generation;
    const chosenDay = isIsoDay(day.input.value) ? day.input.value : isoDay();
    const chosenBook = book.input.value;
    clear(body);
    body.append(h("div", { class: "state", "aria-hidden": "true" }, [1, 2, 3].map(() => h("span", { class: "skeleton skeleton--row" }))));
    const result = await loadOrAsk(async () => {
      const [cash, expenses] = await Promise.all([
        api.get("/api/v2/enterprise/mandi/cashbook", { signal, query: { book: chosenBook, date: chosenDay } }),
        api.get("/api/v2/enterprise/mandi/expenses", { signal, query: { from_date: chosenDay, to_date: chosenDay } }),
      ]);
      return { book: cash.data, expenses: expenses.data };
    }, signal);
    if (!result || mine !== generation || signal.aborted) return;
    clear(printHead);
    printHead.append(reportHead(me, `${S.cashTitle} - ${chosenBook === "BANK" ? S.cashBookBank : S.cashBookCash}`, formatDay(chosenDay)));
    clear(body);
    body.append(bookCard(result.book), expensesCard(result.expenses));
  }
}

function stat(name, paise) {
  return h("div", {}, h("p", { class: "kv__label", text: name }), h("p", { class: "kv__value", text: formatMoney(paise) }));
}

function bookCard(book) {
  const rows = Array.isArray(book?.rows) ? book.rows : [];
  const close = book?.dayClose || null;
  return h("section", { class: "card", "aria-label": S.cashTitle },
    h("div", { class: "kv" },
      stat(S.cashOpening, book?.openingPaise), stat(S.cashIn, book?.inPaise),
      stat(S.cashOut, book?.outPaise), stat(S.cashClosing, book?.closingPaise)),
    close ? h("div", { class: "kv" },
      h("div", {}, h("span", { class: "chip chip--ok", text: S.cashDayClose })),
      stat(S.cashExpected, close.expectedPaise), stat(S.cashCounted, close.countedPaise),
      stat(S.cashDifference, close.differencePaise)) : null,
    book?.truncated ? h("p", { class: "note-line", text: S.cashTruncated }) : null,
    dataTable({
      caption: S.cashTitle, emptyTitle: S.cashEmpty, emptyHint: S.cashEmptyHint, rows,
      columns: [
        { key: "at", label: S.cashTime, render: (row) => formatTime(row.at) },
        { key: "source", label: S.cashWhat, strong: true, render: (row) => h("span", {},
          label(S.sources, row.source, S.sourceOther), row.label ? ` - ${row.label}` : "") },
        { key: "mode", label: S.cashMode, render: (row) => label(S.modeNames, row.mode, S.noValue) },
        { key: "reference", label: S.cashReference, render: (row) => row.reference || S.noValue },
        { key: "amountPaise", label: S.colAmount, numeric: true, strong: true,
          render: (row) => h("span", { class: row.amountPaise >= 0 ? "num-positive" : "num-negative" }, formatMoney(row.amountPaise)) },
      ],
    }));
}

function expensesCard(expenses) {
  const rows = Array.isArray(expenses?.rows) ? expenses.rows : [];
  return h("section", { class: "card", "aria-label": S.expensesTitle },
    h("div", { class: "card__head" }, h("h2", { text: S.expensesTitle }),
      h("span", { class: "table__strong", text: `${S.expensesTotal}: ${formatMoney(expenses?.totalPaise)}` })),
    expenses?.truncated ? h("p", { class: "note-line", text: S.cashTruncated }) : null,
    dataTable({
      caption: S.expensesTitle, emptyTitle: S.expensesEmpty, emptyHint: S.expensesEmptyHint, rows,
      columns: [
        { key: "category", label: S.colCategory, strong: true, render: (row) => row.category || S.noValue },
        { key: "note", label: S.colNote, render: (row) => row.note || S.noValue },
        { key: "mode", label: S.colMode, render: (row) => label(S.modeNames, row.mode, S.noValue) },
        { key: "amountPaise", label: S.colAmount, numeric: true, strong: true,
          render: (row) => h("span", { class: row.reversed ? "is-sub" : "" }, formatMoney(row.amountPaise)) },
        { key: "status", label: S.colStatus, render: (row) => (row.reversed ? h("span", { class: "chip chip--bad", text: S.entryVoided }) : "") },
      ],
    }));
}
