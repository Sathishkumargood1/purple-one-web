// Day book: every entry of one day in time order, with the totals of the day. View only, printable.
import { S, label } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear } from "../core/dom.js";
import { formatMoney, formatTime } from "../core/format.js";
import { dataTable } from "../components/datatable.js";
import { card, figure, reportPage } from "../components/reportpage.js";
import { h } from "../core/dom.js";

export function mount(container, ctx) {
  clear(container);
  container.append(reportPage({
    ...ctx, title: S.tileDayBook, mode: "day",
    run: (p) => api.get("/api/v2/enterprise/mandi/books/day-book", { signal: ctx.signal, query: { date: p.day } }).then((r) => r.data),
    draw: (book) => [
      card(S.dayBookTotals, h("div", { class: "kv" },
        figure(S.dayBookCustomer, formatMoney(book?.customerBillsPaise)), figure(S.dayBookFarmer, formatMoney(book?.farmerBillsPaise)),
        figure(S.dayBookReceipts, formatMoney(book?.receiptsPaise)), figure(S.dayBookPayments, formatMoney(book?.paymentsPaise)),
        figure(S.dayBookExpenses, formatMoney(book?.expensesPaise)))),
      card(S.tileDayBook,
        book?.truncated ? h("p", { class: "note-line", text: S.reportTruncated }) : null,
        dataTable({
          caption: S.tileDayBook, emptyTitle: S.dayBookEmpty, emptyHint: S.dayBookEmptyHint, rows: book?.rows || [],
          columns: [
            { key: "at", label: S.cashTime, render: (r) => formatTime(r.at) },
            { key: "source", label: S.cashWhat, strong: true, render: (r) => label(S.daySources, r.source, S.sourceOther) },
            { key: "label", label: S.colParty, render: (r) => r.label || S.noValue },
            { key: "number", label: S.colDocument, render: (r) => r.number || S.noValue },
            { key: "mode", label: S.cashMode, render: (r) => label(S.modeNames, r.mode, S.noValue) },
            { key: "amountPaise", label: S.colAmount, numeric: true, strong: true,
              render: (r) => h("span", { class: r.amountPaise < 0 ? "num-negative" : "" }, formatMoney(r.amountPaise)) },
          ],
        })),
    ],
  }));
  return () => clear(container);
}
