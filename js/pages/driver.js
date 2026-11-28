// Farmer bills grouped by vehicle and driver for a period. View only, printable.
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear, h } from "../core/dom.js";
import { formatCount, formatMoney, formatWeight } from "../core/format.js";
import { dataTable } from "../components/datatable.js";
import { card, reportPage } from "../components/reportpage.js";

export function mount(container, ctx) {
  clear(container);
  container.append(reportPage({
    ...ctx, title: S.tileDriver, mode: "range",
    run: (p) => api.get("/api/v2/enterprise/mandi/reports/driver-bills", { signal: ctx.signal, query: { from_date: p.from, to_date: p.to } }).then((r) => r.data),
    draw: (report) => {
      const rows = report?.rows || [];
      const total = { vehicleNumber: S.pnlTotals, netPaise: report?.totalNetPaise, isTotal: true };
      return [card(S.tileDriver,
        report?.truncated ? h("p", { class: "note-line", text: S.reportTruncated }) : null,
        dataTable({
          caption: S.tileDriver, emptyTitle: S.driverEmpty, emptyHint: S.driverEmptyHint, rows: rows.length ? [...rows, total] : [],
          columns: [
            { key: "vehicleNumber", label: S.colVehicle, strong: true, render: (r) => r.vehicleNumber || r.vehicleName || S.noValue },
            { key: "driverName", label: S.colDriver, render: (r) => (r.isTotal ? "" : r.driverName || S.noValue) },
            { key: "partyName", label: S.colFarmer, render: (r) => (r.isTotal ? "" : r.partyName || S.partyUnknown) },
            { key: "bills", label: S.colBills, numeric: true, render: (r) => (r.isTotal ? "" : formatCount(r.bills)) },
            { key: "bags", label: S.colBagsShort, numeric: true, render: (r) => (r.isTotal ? "" : formatCount(r.bags)) },
            { key: "weightKg", label: S.docWeight, numeric: true, render: (r) => (r.isTotal ? "" : formatWeight(r.weightKg)) },
            { key: "grossPaise", label: S.docGross, numeric: true, render: (r) => (r.isTotal ? "" : formatMoney(r.grossPaise)) },
            { key: "netPaise", label: S.colNet, numeric: true, strong: true, render: (r) => formatMoney(r.netPaise) },
          ],
        }))];
    },
  }));
  return () => clear(container);
}
