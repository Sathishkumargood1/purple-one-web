// Daily summary: what arrived (by vehicle and by farmer) and what customers bought, for one day. View only, printable.
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear, h } from "../core/dom.js";
import { formatCount, formatMoney, formatQty } from "../core/format.js";
import { dataTable } from "../components/datatable.js";
import { card, reportPage } from "../components/reportpage.js";
import { partyLabel, vehicleLabel } from "../components/names.js";

export function mount(container, ctx) {
  clear(container);
  container.append(reportPage({
    ...ctx, title: S.tileDailySummary, mode: "day",
    run: (p) => api.get("/api/v2/enterprise/mandi/reports/daily-summary", { signal: ctx.signal, query: { date: p.day } }).then((r) => r.data),
    draw: (report) => {
      const vehicles = report?.vehicles || [];
      const farmers = report?.farmers || [];
      const customers = report?.customers || [];
      if (vehicles.length === 0 && farmers.length === 0 && customers.length === 0) {
        return [card(S.tileDailySummary, dataTable({ caption: S.tileDailySummary, emptyTitle: S.dsEmpty, emptyHint: S.dsEmptyHint, rows: [], columns: [] }))];
      }
      const vt = report.vehicleTotals || {};
      const ft = report.farmerTotals || {};
      const qtyOf = (r) => formatQty(r.bags, r.weightKg);
      const note = report.truncated ? h("p", { class: "note-line", text: S.reportTruncated }) : null;
      return [
        card(S.dsSectionVehicles, note, dataTable({
          caption: S.dsSectionVehicles, emptyTitle: S.dsEmpty, emptyHint: S.dsEmptyHint,
          rows: vehicles.length ? [...vehicles, { isTotal: true, bags: vt.bags, weightKg: vt.weightKg }] : [],
          columns: [
            { key: "name", label: S.colVehicle, strong: true, render: (r) => (r.isTotal ? S.pnlTotals : vehicleLabel(r.vehicleId, r.vehicleName)) },
            { key: "qty", label: S.colArrived, numeric: true, render: qtyOf },
          ],
        })),
        card(S.dsSectionFarmers, dataTable({
          caption: S.dsSectionFarmers, emptyTitle: S.dsEmpty, emptyHint: S.dsEmptyHint,
          rows: farmers.length ? [...farmers, { isTotal: true, bags: ft.bags, weightKg: ft.weightKg }] : [],
          columns: [
            { key: "name", label: S.colFarmer, strong: true, render: (r) => (r.isTotal ? S.pnlTotals : partyLabel(r.farmerName)) },
            { key: "qty", label: S.colArrived, numeric: true, render: qtyOf },
          ],
        })),
        card(S.dsSectionCustomers, dataTable({
          caption: S.dsSectionCustomers, emptyTitle: S.dsEmpty, emptyHint: S.dsEmptyHint,
          rows: customers.length ? [...customers, { isTotal: true, totalPaise: report.customerTotalPaise }] : [],
          columns: [
            { key: "name", label: S.colParty, strong: true, render: (r) => (r.isTotal ? S.pnlTotals : partyLabel(r.customerName)) },
            { key: "bills", label: S.colBillsShort, numeric: true, render: (r) => (r.isTotal ? "" : formatCount(r.bills)) },
            { key: "total", label: S.colPurchase, numeric: true, strong: true, render: (r) => formatMoney(r.totalPaise) },
          ],
        })),
      ];
    },
  }));
  return () => clear(container);
}
