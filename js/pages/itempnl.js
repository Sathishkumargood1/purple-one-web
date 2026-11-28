// Profit by item for a period. View only, printable.
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear, h } from "../core/dom.js";
import { formatMoney } from "../core/format.js";
import { dataTable } from "../components/datatable.js";
import { card, reportPage } from "../components/reportpage.js";

const money = (paise) => h("span", { class: paise < 0 ? "num-negative" : "" }, formatMoney(paise));

export function mount(container, ctx) {
  clear(container);
  container.append(reportPage({
    ...ctx, title: S.tileItemPnl, mode: "range",
    run: (p) => api.get("/api/v2/enterprise/mandi/reports/item-pnl", { signal: ctx.signal, query: { from_date: p.from, to_date: p.to } }).then((r) => r.data),
    draw: (report) => {
      const rows = report?.rows || [];
      const total = { productName: S.pnlTotals, netPaise: report?.totalNetPaise, isTotal: true };
      return [card(S.tileItemPnl,
        report?.truncated ? h("p", { class: "note-line", text: S.reportTruncated }) : null,
        dataTable({
          caption: S.tileItemPnl, emptyTitle: S.itemPnlEmpty, emptyHint: S.itemPnlEmptyHint, rows: rows.length ? [...rows, total] : [],
          columns: [
            { key: "productName", label: S.colProduct, strong: true, render: (r) => r.productName || S.itemFallback },
            { key: "commissionPaise", label: S.colCommission, numeric: true, render: (r) => (r.isTotal ? "" : money(r.commissionPaise)) },
            { key: "rateDifferencePaise", label: S.colRateDiff, numeric: true, render: (r) => (r.isTotal ? "" : money(r.rateDifferencePaise)) },
            { key: "stockWastagePaise", label: S.colWastage, numeric: true, render: (r) => (r.isTotal ? "" : money(r.stockWastagePaise)) },
            { key: "outsideMarginPaise", label: S.colOutsideMargin, numeric: true, render: (r) => (r.isTotal ? "" : money(r.outsideMarginPaise)) },
            { key: "outsideWastagePaise", label: S.colOutsideWastage, numeric: true, render: (r) => (r.isTotal ? "" : money(r.outsideWastagePaise)) },
            { key: "netPaise", label: S.colNet, numeric: true, strong: true, render: (r) => money(r.netPaise) },
          ],
        }))];
    },
  }));
  return () => clear(container);
}
