// Farmer advances: money paid before the settlement bill. View only, printable.
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear, h } from "../core/dom.js";
import { formatDate, formatMoney } from "../core/format.js";
import { dataTable } from "../components/datatable.js";
import { card, figure, reportPage } from "../components/reportpage.js";

export function mount(container, ctx) {
  clear(container);
  container.append(reportPage({
    ...ctx, title: S.tileAdvances, mode: "none",
    run: () => api.get("/api/v2/enterprise/mandi/advances", { signal: ctx.signal }).then((r) => r.data),
    draw: (report) => [card(S.tileAdvances,
      h("div", { class: "kv" }, figure(S.advancesTotal, formatMoney(report?.totalOutstandingPaise))),
      report?.truncated ? h("p", { class: "note-line", text: S.reportTruncated }) : null,
      dataTable({
        caption: S.tileAdvances, emptyTitle: S.advancesEmpty, emptyHint: S.advancesEmptyHint, rows: report?.rows || [],
        columns: [
          { key: "partyName", label: S.colFarmer, strong: true, render: (r) => r.partyName || S.partyUnknown },
          { key: "outstandingPaise", label: S.advancesTotal, numeric: true, strong: true, render: (r) => formatMoney(r.outstandingPaise) },
          { key: "advanceGivenPaise", label: S.colAdvance, numeric: true, render: (r) => formatMoney(r.advanceGivenPaise) },
          { key: "lastAdvanceAt", label: S.colLastAdvance, render: (r) => formatDate(r.lastAdvanceAt) },
        ],
      }))],
  }));
  return () => clear(container);
}
