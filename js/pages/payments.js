// Receipts and payments, newest first, 50 at a time. View only, printable.
import { S, label } from "../core/strings.js";
import * as api from "../core/api.js";
import { h } from "../core/dom.js";
import { formatDate, formatMoney } from "../core/format.js";
import { listPage, mountPage } from "../components/listpage.js";

export function mount(container, ctx) {
  return mountPage(container, listPage({
    ...ctx, title: S.tilePayments, emptyTitle: S.paymentsEmpty, emptyHint: S.paymentsEmptyHint,
    columns: [
      { key: "paymentNumber", label: S.colDocument, strong: true, render: (r) => r.paymentNumber || S.noValue },
      { key: "createdAt", label: S.colDate, render: (r) => formatDate(r.createdAt) },
      { key: "partyName", label: S.colParty, render: (r) => r.partyName || S.partyUnknown },
      { key: "kind", label: S.colKind, render: (r) => h("span", {}, label(S.paymentKinds, r.kind, S.entryOther),
        r.voided ? h("span", { class: "chip chip--bad", text: S.paymentVoided }) : null) },
      { key: "mode", label: S.cashMode, render: (r) => label(S.modeNames, r.mode, S.noValue) },
      { key: "reference", label: S.colReference, render: (r) => r.reference || S.noValue },
      { key: "amountPaise", label: S.colAmount, numeric: true, strong: true, render: (r) => formatMoney(r.amountPaise) },
    ],
    fetchPage: (cursor) => api.get("/api/v2/enterprise/mandi/payments", {
      signal: ctx.signal, query: { limit: 50, cursor: cursor || undefined },
    }),
  }));
}
