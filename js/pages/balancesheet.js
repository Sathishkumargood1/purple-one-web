// Simple management balance sheet as of a day. View only, printable. Stock held is not valued (the server says so).
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear, h } from "../core/dom.js";
import { formatMoney } from "../core/format.js";
import { dataTable } from "../components/datatable.js";
import { card, figure, reportPage } from "../components/reportpage.js";

export function mount(container, ctx) {
  clear(container);
  container.append(reportPage({
    ...ctx, title: S.tileBalanceSheet, mode: "asof",
    run: (p) => api.get("/api/v2/enterprise/mandi/books/balance-sheet", { signal: ctx.signal, query: { as_of: p.day } }).then((r) => r.data),
    draw: (bs) => {
      const rows = [
        { name: S.bsCash, paise: bs?.cashPaise }, { name: S.bsBank, paise: bs?.bankPaise },
        { name: S.bsCustomers, paise: bs?.customersOweUsPaise }, { name: S.bsAssets, paise: bs?.assetsTotalPaise, total: true },
        { name: S.bsSuppliers, paise: bs?.weOweSuppliersPaise }, { name: S.bsLiabilities, paise: bs?.liabilitiesTotalPaise, total: true },
        { name: S.bsCapital, paise: bs?.capitalNetPaise }, { name: S.bsProfit, paise: bs?.profitToDatePaise },
        { name: S.bsFunds, paise: bs?.ownersFundsPaise, total: true },
      ];
      return [card(S.tileBalanceSheet,
        h("div", { class: "kv" },
          h("div", {}, h("span", { class: bs?.balanced ? "chip chip--ok" : "chip chip--bad", text: bs?.balanced ? S.bsBalanced : S.bsNotBalanced })),
          bs?.balanced ? null : figure(S.trialDifference, formatMoney(bs?.differencePaise))),
        dataTable({
          caption: S.tileBalanceSheet, emptyTitle: S.pnlEmpty, emptyHint: S.pnlEmptyHint, rows: bs ? rows : [],
          columns: [
            { key: "name", label: S.colDetails, strong: true, render: (r) => r.name },
            { key: "paise", label: S.colAmount, numeric: true, strong: true, render: (r) => formatMoney(r.paise) },
          ],
        }),
        bs && bs.stockValued === false ? h("p", { class: "note-line", text: S.bsStockNote }) : null)];
    },
  }));
  return () => clear(container);
}
