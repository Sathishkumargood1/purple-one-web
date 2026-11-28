// Daily profit and loss for a range of days. View only, printable. Money is integer paise, summed with integer math.
import { h, clear } from "../core/dom.js";
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { alertDialog } from "../core/dialog.js";
import { loadOrAsk } from "../core/load.js";
import { formatDay, formatMoney, isIsoDay, isoDay } from "../core/format.js";
import { dateField } from "../components/field.js";
import { dataTable } from "../components/datatable.js";
import { printButton, reportHead } from "../components/printbar.js";

const PROFIT_LINES = ["commissionParty", "commissionCustomer", "rateGain", "rateLoss", "stockWastageLoss", "crateRent",
  "crateLost", "crateWriteOff", "badDebt", "operatingExpense", "outsideTradeMargin", "outsideWastageLoss"];
const PASS_LINES = ["passThroughRent", "passThroughSungam", "passThroughHamali", "passThroughHamaliPaid"];

/** First day of this month as "yyyy-mm-dd". */
function monthStart() {
  const now = new Date();
  return isoDay(new Date(now.getFullYear(), now.getMonth(), 1));
}

const num = (value) => (Number.isSafeInteger(value) ? value : 0);

function moneyCell(paise) {
  return h("span", { class: paise < 0 ? "num-negative" : "" }, formatMoney(paise));
}

/** The four columns of the day table, worked out from the line set of one day (or of the totals). */
function summaryOf(set) {
  const commission = num(set.commissionParty) + num(set.commissionCustomer);
  const rate = num(set.rateGain) + num(set.rateLoss);
  const expense = num(set.operatingExpense);
  const net = num(set.netPnl);
  return { commission, rate, expense, other: net - commission - rate - expense, net };
}

/**
 * @param {HTMLElement} container
 * @param {{me: any, signal: AbortSignal, query: URLSearchParams}} ctx
 * @returns {() => void} destroy
 */
export function mount(container, ctx) {
  const { me, signal, query } = ctx;
  const from = dateField({ id: "pnl-from", label: S.filterFrom, value: isIsoDay(query.get("from")) ? query.get("from") : monthStart() });
  const to = dateField({ id: "pnl-to", label: S.filterTo, value: isIsoDay(query.get("to")) ? query.get("to") : isoDay() });
  const body = h("div", { class: "page-body" });
  const printHead = h("div", {});
  let generation = 0;

  const form = h("form", { class: "card filters no-print", novalidate: "", on: { submit: onSubmit } },
    from.element, to.element,
    h("div", { class: "filters__actions" }, h("button", { type: "submit", class: "btn btn--primary", text: S.filterApply })));

  clear(container);
  container.append(h("div", { class: "page" },
    printHead,
    h("div", { class: "page-head no-print" }, h("h1", { text: S.pnlTitle }), printButton()),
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
    const result = await loadOrAsk(() => api.get("/api/v2/enterprise/mandi/pnl/daily", {
      signal, query: { from_date: start, to_date: end },
    }), signal);
    if (!result || mine !== generation || signal.aborted) return;
    clear(printHead);
    printHead.append(reportHead(me, S.pnlTitle, S.statementPeriod(formatDay(start), formatDay(end))));
    clear(body);
    body.append(...cards(result.data));
  }
}

function cards(report) {
  const days = Array.isArray(report?.days) ? report.days : [];
  const totals = report?.totals || {};
  const total = summaryOf(totals);
  const dayRows = days.map((day) => ({ ...summaryOf(day), date: day.date }));
  const tableRows = dayRows.length === 0 ? [] : [...dayRows, { ...total, date: null, isTotal: true }];

  const dayTable = dataTable({
    caption: S.pnlTitle, emptyTitle: S.pnlEmpty, emptyHint: S.pnlEmptyHint, rows: tableRows,
    columns: [
      { key: "date", label: S.pnlColDay, strong: true, render: (row) => (row.isTotal ? S.pnlTotals : formatDay(row.date)) },
      { key: "commission", label: S.pnlColCommission, numeric: true, render: (row) => moneyCell(row.commission) },
      { key: "rate", label: S.pnlColRate, numeric: true, render: (row) => moneyCell(row.rate) },
      { key: "expense", label: S.pnlColExpense, numeric: true, render: (row) => moneyCell(row.expense) },
      { key: "other", label: S.pnlColOther, numeric: true, render: (row) => moneyCell(row.other) },
      { key: "net", label: S.pnlColNet, numeric: true, strong: true, render: (row) => moneyCell(row.net) },
    ],
  });

  const breakdownRows = PROFIT_LINES.map((key) => ({ name: S.pnlLines[key], paise: num(totals[key]) })).filter((row) => row.paise !== 0);
  const passRows = PASS_LINES.map((key) => ({ name: S.pnlPassLines[key], paise: num(totals[key]) })).filter((row) => row.paise !== 0);
  const reasons = (Array.isArray(report?.rateDifferenceByReason) ? report.rateDifferenceByReason : [])
    .filter((row) => num(row.amountPaise) !== 0);
  const moneyColumns = [
    { key: "name", label: S.colDetails, strong: true, render: (row) => row.name },
    { key: "paise", label: S.colAmount, numeric: true, render: (row) => moneyCell(row.paise) },
  ];

  return [
    h("section", { class: "card", "aria-label": S.pnlNet },
      h("div", { class: "kv" }, h("div", {}, h("p", { class: "kv__label", text: S.pnlNet }),
        h("p", { class: `kv__value ${total.net < 0 ? "num-negative" : "num-positive"}`, text: formatMoney(total.net) }))),
      dayTable),
    breakdownRows.length === 0 ? null : h("section", { class: "card", "aria-label": S.pnlBreakdown },
      h("div", { class: "card__head" }, h("h2", { text: S.pnlBreakdown })),
      dataTable({ caption: S.pnlBreakdown, emptyTitle: S.pnlEmpty, emptyHint: S.pnlEmptyHint, rows: breakdownRows, columns: moneyColumns })),
    passRows.length === 0 ? null : h("section", { class: "card", "aria-label": S.pnlPassThrough },
      h("div", { class: "card__head" }, h("h2", { text: S.pnlPassThrough })),
      dataTable({ caption: S.pnlPassThrough, emptyTitle: S.pnlEmpty, emptyHint: S.pnlEmptyHint, rows: passRows, columns: moneyColumns })),
    reasons.length === 0 ? null : h("section", { class: "card", "aria-label": S.pnlColRate },
      h("div", { class: "card__head" }, h("h2", { text: S.pnlColRate })),
      dataTable({
        caption: S.pnlColRate, emptyTitle: S.pnlEmpty, emptyHint: S.pnlEmptyHint, rows: reasons,
        columns: [
          { key: "reason", label: S.colDetails, strong: true, render: (row) => row.reason || S.noValue },
          { key: "amountPaise", label: S.colAmount, numeric: true, render: (row) => moneyCell(row.amountPaise) },
        ],
      })),
  ].filter(Boolean);
}
