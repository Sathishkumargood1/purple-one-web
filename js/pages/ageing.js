// Customer ageing: what each customer owes and how old it is. View only, printable.
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear, h } from "../core/dom.js";
import { formatDay, formatMoney, isIsoDay } from "../core/format.js";
import { dataTable } from "../components/datatable.js";
import { card, figure, reportPage } from "../components/reportpage.js";

export function mount(container, ctx) {
  clear(container);
  container.append(reportPage({
    ...ctx, title: S.tileAgeing, mode: "none",
    run: () => api.get("/api/v2/enterprise/mandi/ageing", { signal: ctx.signal }).then((r) => r.data),
    draw: (report) => {
      const t = report?.totals || {};
      return [card(S.tileAgeing,
        h("div", { class: "kv" },
          figure(S.ageingTitleTotal, formatMoney(t.totalPaise)), figure(S.colBucket1, formatMoney(t.bucket0to7Paise)),
          figure(S.colBucket2, formatMoney(t.bucket8to30Paise)), figure(S.colBucket3, formatMoney(t.bucket31PlusPaise)),
          figure(S.colOverdue, formatMoney(t.overduePaise))),
        isIsoDay(report?.asOf) ? h("p", { class: "note-line", text: formatDay(report.asOf) }) : null,
        report?.truncated ? h("p", { class: "note-line", text: S.reportTruncated }) : null,
        dataTable({
          caption: S.tileAgeing, emptyTitle: S.ageingEmpty, emptyHint: S.ageingEmptyHint, rows: report?.rows || [],
          columns: [
            { key: "partyName", label: S.colParty, strong: true, render: (r) => r.partyName || S.partyUnknown },
            { key: "phone", label: S.colPhone, render: (r) => r.phone || S.noValue },
            { key: "balancePaise", label: S.colDue, numeric: true, strong: true, render: (r) => formatMoney(r.balancePaise) },
            { key: "b1", label: S.colBucket1, numeric: true, render: (r) => formatMoney(r.bucket0to7Paise) },
            { key: "b2", label: S.colBucket2, numeric: true, render: (r) => formatMoney(r.bucket8to30Paise) },
            { key: "b3", label: S.colBucket3, numeric: true, render: (r) => formatMoney(r.bucket31PlusPaise) },
            { key: "oldestDays", label: S.colOldest, numeric: true, render: (r) => `${r.oldestDays} ${S.colDays}` },
            { key: "overdue", label: S.colStatus, render: (r) => (r.overdue ? h("span", { class: "chip chip--bad", text: S.colOverdue }) : "") },
          ],
        }))];
    },
  }));
  return () => clear(container);
}
