// Crate types with stock: total, available, with customers, lost and damaged. View only, printable.
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear } from "../core/dom.js";
import { formatCount, formatMoney } from "../core/format.js";
import { dataTable } from "../components/datatable.js";
import { card, reportPage } from "../components/reportpage.js";

export function mount(container, ctx) {
  clear(container);
  container.append(reportPage({
    ...ctx, title: S.tileCrates, mode: "none",
    run: () => api.get("/api/v2/enterprise/mandi/crates/inventory", { signal: ctx.signal }).then((r) => r.data),
    draw: (rows) => [card(S.tileCrates, dataTable({
      caption: S.tileCrates, emptyTitle: S.cratesEmpty, emptyHint: S.cratesEmptyHint, rows: Array.isArray(rows) ? rows : [],
      columns: [
        { key: "name", label: S.colName, strong: true, render: (r) => r.name || S.noValue },
        { key: "total", label: S.colTotal, numeric: true, render: (r) => formatCount(r.total) },
        { key: "available", label: S.colAvailable, numeric: true, strong: true, render: (r) => formatCount(r.available) },
        { key: "rented", label: S.colRented, numeric: true, render: (r) => formatCount(r.rented) },
        { key: "lost", label: S.colLost, numeric: true, render: (r) => formatCount(r.lost) },
        { key: "damaged", label: S.colDamaged, numeric: true, render: (r) => formatCount(r.damaged) },
        { key: "rentPerDayPaise", label: S.colRent, numeric: true, render: (r) => formatMoney(r.rentPerDayPaise) },
        { key: "pricePaise", label: S.colPrice, numeric: true, render: (r) => formatMoney(r.pricePaise) },
        { key: "isActive", label: S.colActive, render: (r) => (r.isActive ? S.yes : S.no) },
      ],
    }))],
  }));
  return () => clear(container);
}
