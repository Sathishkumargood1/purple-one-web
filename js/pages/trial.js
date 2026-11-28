// Trial balance as of a day. View only, printable. A difference between debit and credit is shown, never hidden.
import { S, label } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear, h } from "../core/dom.js";
import { formatMoney } from "../core/format.js";
import { dataTable } from "../components/datatable.js";
import { card, figure, reportPage } from "../components/reportpage.js";

export function mount(container, ctx) {
  clear(container);
  container.append(reportPage({
    ...ctx, title: S.tileTrial, mode: "asof",
    run: (p) => api.get("/api/v2/enterprise/mandi/books/trial-balance", { signal: ctx.signal, query: { as_of: p.day } }).then((r) => r.data),
    draw: (tb) => {
      const rows = tb?.accounts || [];
      const total = { code: "", debitPaise: tb?.debitTotalPaise, creditPaise: tb?.creditTotalPaise, isTotal: true };
      return [
        card(S.tileTrial,
          h("div", { class: "kv" },
            h("div", {}, h("span", { class: tb?.balanced ? "chip chip--ok" : "chip chip--bad", text: tb?.balanced ? S.trialBalanced : S.trialNotBalanced })),
            tb?.balanced ? null : figure(S.trialDifference, formatMoney(tb?.differencePaise))),
          dataTable({
            caption: S.tileTrial, emptyTitle: S.pnlEmpty, emptyHint: S.pnlEmptyHint,
            rows: rows.length ? [...rows, total] : [],
            columns: [
              { key: "code", label: S.trialAccount, strong: true, render: (r) => (r.isTotal ? S.pnlTotals : label(S.trialAccounts, r.code, S.noValue)) },
              { key: "debitPaise", label: S.colDebit, numeric: true, render: (r) => (r.debitPaise ? formatMoney(r.debitPaise) : (r.isTotal ? formatMoney(0) : "")) },
              { key: "creditPaise", label: S.colCredit, numeric: true, render: (r) => (r.creditPaise ? formatMoney(r.creditPaise) : (r.isTotal ? formatMoney(0) : "")) },
            ],
          })),
      ];
    },
  }));
  return () => clear(container);
}
