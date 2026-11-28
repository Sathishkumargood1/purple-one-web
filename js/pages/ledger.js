// Party balances (who owes whom) and, for one party, the statement. View only; both can be printed.
//   #/ledger               list of balances, 50 at a time
//   #/ledger?party=<id>    statement of one party, 100 entries at a time, optional from / to dates
import { h, clear } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { S, label } from "../core/strings.js";
import * as api from "../core/api.js";
import { alertDialog } from "../core/dialog.js";
import { loadOrAsk } from "../core/load.js";
import { formatDate, formatDay, formatMoney, isIsoDay } from "../core/format.js";
import { dateField } from "../components/field.js";
import { pagedTable } from "../components/paged.js";
import { isBillId } from "../components/billcells.js";
import { printButton, reportHead } from "../components/printbar.js";

const BALANCE_PAGE = 50;
const ENTRY_PAGE = 100;

/**
 * @param {HTMLElement} container
 * @param {{me: any, signal: AbortSignal, query: URLSearchParams}} ctx
 * @returns {() => void} destroy
 */
export function mount(container, ctx) {
  const party = ctx.query.get("party");
  clear(container);
  if (party === null) {
    container.append(balancesPage(ctx));
  } else if (isBillId(party)) {   // a party id is a dashed UUID too
    container.append(statementPage(ctx, party));
  } else {
    container.append(h("div", { class: "page" }, h("div", { class: "card state" },
      h("span", { class: "state__icon" }, icon("alert", 40)),
      h("h2", { text: S.notFoundTitle }),
      h("a", { class: "btn btn--primary", href: "#/ledger", text: S.back }))));
  }
  return () => clear(container);
}

/** + they owe us (green), - we owe them (red). */
function balanceCell(paise) {
  if (!Number.isSafeInteger(paise) || paise === 0) return h("span", { text: S.ledgerSettled });
  const receive = paise > 0;
  return h("span", { class: receive ? "num-positive" : "num-negative" },
    `${formatMoney(Math.abs(paise))} ${receive ? S.ledgerToReceive : S.ledgerToPay}`);
}

function balancesPage({ me, signal }) {
  const list = pagedTable({
    signal, caption: S.ledgerTitle, emptyTitle: S.ledgerEmpty, emptyHint: S.ledgerEmptyHint,
    columns: [
      { key: "partyName", label: S.colParty, strong: true, render: (row) => row.partyName || S.partyUnknown },
      { key: "balancePaise", label: S.colBalance, numeric: true, render: (row) => balanceCell(row.balancePaise) },
      {
        key: "statement", label: S.ledgerStatement,
        render: (row) => (isBillId(row.partyId)
          ? h("a", { class: "link-strong", href: `#/ledger?party=${row.partyId}`, text: S.ledgerStatement })
          : ""),
      },
    ],
    fetchPage: (cursor) => api.get("/api/v2/enterprise/mandi/ledger/balances", {
      signal, query: { limit: BALANCE_PAGE, cursor: cursor || undefined },
    }),
  });
  list.reload();
  return h("div", { class: "page" },
    reportHead(me, S.ledgerTitle),
    h("div", { class: "page-head no-print" }, h("h1", { text: S.ledgerTitle }), printButton()),
    h("section", { class: "card", "aria-label": S.ledgerTitle }, list.element));
}

function statementPage({ me, signal, query }, partyId) {
  const startFrom = isIsoDay(query.get("from")) ? query.get("from") : "";
  const startTo = isIsoDay(query.get("to")) ? query.get("to") : "";
  const from = dateField({ id: "led-from", label: S.filterFrom, value: startFrom });
  const to = dateField({ id: "led-to", label: S.filterTo, value: startTo });
  const nameEl = h("h1", { text: S.ledgerStatementTitle });
  const balanceEl = h("p", { class: "kv__value", text: S.noValue });
  const printHead = h("div", {});
  let applied = { from: startFrom, to: startTo };
  let partyName = "";

  const list = pagedTable({
    signal, caption: S.ledgerStatementTitle, emptyTitle: S.ledgerEntryEmpty, emptyHint: S.ledgerEntryEmptyHint,
    columns: [
      { key: "createdAt", label: S.colDate, render: (row) => formatDate(row.createdAt) },
      { key: "billNumber", label: S.colDocument, strong: true, render: (row) => row.billNumber || S.noValue },
      {
        key: "entryType", label: S.colDetails,
        render: (row) => h("span", {},
          label(S.entryTypes, row.entryType, S.entryOther),
          row.voided ? h("span", { class: "chip chip--bad", text: S.entryVoided }) : null),
      },
      { key: "signedPaise", label: S.colAmount, numeric: true, render: (row) => formatMoney(row.signedPaise) },
      { key: "balanceAfterPaise", label: S.colRunning, numeric: true, render: (row) => balanceCell(row.balanceAfterPaise) },
    ],
    fetchPage: async (cursor) => {
      const asked = applied;   // the filters this call was made for
      const answer = await api.get(`/api/v2/enterprise/mandi/ledger/${partyId}`, {
        signal,
        query: { limit: ENTRY_PAGE, cursor: cursor || undefined, from_date: asked.from, to_date: asked.to },
      });
      // Without dates the newest entry carries the party's current balance; with dates the balance is not shown,
      // because "balance after the last entry of the period" could be mistaken for today's balance.
      if (!cursor && asked === applied) {   // an answer for filters that were replaced meanwhile is dropped by the list
        const newest = answer.data?.[0];
        balanceEl.replaceChildren(asked.from === "" && asked.to === "" && newest
          ? balanceCell(newest.balanceAfterPaise) : S.noValue);
      }
      return answer;
    },
  });

  function refreshPrintHead() {
    clear(printHead);
    const period = applied.from || applied.to
      ? S.statementPeriod(applied.from ? formatDay(applied.from) : S.noValue, applied.to ? formatDay(applied.to) : S.noValue)
      : S.statementAllDates;
    printHead.append(reportHead(me, partyName ? S.statementFor(partyName) : S.ledgerStatementTitle, period));
  }

  async function loadName() {
    // The name comes from this party's newest bill; a party that has only payments prints without a name.
    const found = await loadOrAsk(() => api.get("/api/v2/enterprise/mandi/bills", {
      signal, query: { party_id: partyId, limit: 1 },
    }), signal);
    partyName = String(found?.data?.[0]?.partyName || "").trim();
    nameEl.textContent = partyName ? S.statementFor(partyName) : S.ledgerStatementTitle;
    refreshPrintHead();
  }

  async function onSubmit(event) {
    event.preventDefault();
    const next = { from: from.input.value, to: to.input.value };
    if (next.from && next.to && next.from > next.to) {
      await alertDialog(S.filterDateOrder, { title: S.errorTitle });
      return;
    }
    applied = next;
    refreshPrintHead();
    list.reload();
  }

  refreshPrintHead();
  loadName();
  list.reload();
  return h("div", { class: "page" },
    printHead,
    h("div", { class: "page-head no-print" },
      h("a", { class: "btn btn--secondary", href: "#/ledger" }, icon("arrow", 16), h("span", { text: S.back })),
      printButton()),
    h("section", { class: "card" },
      h("div", { class: "card__body" }, nameEl, h("p", { class: "kv__label", text: S.colBalance }), balanceEl)),
    h("form", { class: "card filters", novalidate: "", on: { submit: onSubmit } },
      from.element, to.element,
      h("div", { class: "filters__actions" },
        h("button", { type: "submit", class: "btn btn--primary", text: S.filterApply }))),
    h("section", { class: "card", "aria-label": S.ledgerStatementTitle }, list.element));
}
