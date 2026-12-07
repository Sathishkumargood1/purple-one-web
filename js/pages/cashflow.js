// Daily cashflow: the day's sales split Cash / Bank / Credit, then money in, money out, net and closing for the
// Cash book and the Bank book side by side. Owner top-up and withdrawal are their own lines, so the closing figure
// is the one the Cash Book shows. View only, printable.
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear, h } from "../core/dom.js";
import { formatMoney } from "../core/format.js";
import { dataTable } from "../components/datatable.js";
import { card, figure, reportPage } from "../components/reportpage.js";

export function mount(container, ctx) {
  clear(container);
  container.append(reportPage({
    ...ctx, title: S.tileCashflow, mode: "day",
    run: (p) => api.get("/api/v2/enterprise/mandi/reports/cashflow", { signal: ctx.signal, query: { date: p.day } }).then((r) => r.data),
    draw: (report) => {
      const c = report?.cash || {};
      const b = report?.bank || {};
      const s = report?.sales || {};
      const ci = c.inflows || {};
      const bi = b.inflows || {};
      const co = c.outflows || {};
      const bo = b.outflows || {};
      // [label, cash, bank, always shown, strong]
      const lines = [
        [S.cfOpening, c.openingPaise, b.openingPaise, true, true],
        [S.cfInTodaySales, ci.todaySalesPaise, bi.todaySalesPaise],
        [S.cfInOldCollections, ci.oldCollectionsPaise, bi.oldCollectionsPaise],
        [S.cfInOtherReceipts, ci.otherReceiptsPaise, bi.otherReceiptsPaise],
        [S.cfInOwnerTopup, ci.ownerTopupPaise, bi.ownerTopupPaise],
        [S.cfInStaffReturn, ci.staffReturnPaise, bi.staffReturnPaise],
        [S.cfInTotal, ci.totalPaise, bi.totalPaise, true, true],
        [S.cfOutFarmerPaid, co.farmerPaidPaise, bo.farmerPaidPaise],
        [S.cfOutRefunds, co.refundsPaise, bo.refundsPaise],
        [S.cfOutRent, co.rentPayoutPaise, bo.rentPayoutPaise],
        [S.cfOutExpenses, co.expensesPaise, bo.expensesPaise],
        [S.cfOutMarketFee, co.marketFeePaise, bo.marketFeePaise],
        [S.cfOutOwnerWithdrawal, co.ownerWithdrawalPaise, bo.ownerWithdrawalPaise],
        [S.cfOutTotal, co.totalPaise, bo.totalPaise, true, true],
        [S.cfNet, c.netPaise, b.netPaise, true, true],
        [S.cfClosing, c.closingPaise, b.closingPaise, true, true],
      ].filter(([, cash, bank, always]) => always || cash || bank)
        .map(([label, cash, bank, , strong]) => ({ label, cash, bank, strong: Boolean(strong) }));
      const close = report?.dayClose;
      return [
        card(S.cfSales, h("div", { class: "kv" },
          figure(S.cfSalesTotal, formatMoney(s.totalPaise)), figure(S.cfSalesCash, formatMoney(s.cashPaise)),
          figure(S.cfSalesBank, formatMoney(s.bankPaise)), figure(S.cfSalesCredit, formatMoney(s.creditPaise)))),
        card(S.tileCashflow,
          report?.truncated ? h("p", { class: "note-line", text: S.reportTruncated }) : null,
          report && (report.cash?.ties === false || report.bank?.ties === false) ? h("p", { class: "note-line", text: S.cfNotTied }) : null,
          dataTable({
            caption: S.tileCashflow, emptyTitle: S.dsEmpty, emptyHint: S.dsEmptyHint, rows: report ? lines : [],
            columns: [
              { key: "label", label: S.cfColLine, strong: true, render: (r) => r.label },
              { key: "cash", label: S.cfBookCash, numeric: true, strong: true, render: (r) => formatMoney(r.cash) },
              { key: "bank", label: S.cfBookBank, numeric: true, strong: true, render: (r) => formatMoney(r.bank) },
            ],
          })),
        close ? card(S.cfDayClose, h("div", { class: "kv" },
          figure(S.cfExpected, formatMoney(close.expectedPaise)), figure(S.cfCounted, formatMoney(close.countedPaise)),
          figure(S.cfDifference, formatMoney(close.differencePaise)))) : null,
      ];
    },
  }));
  return () => clear(container);
}
