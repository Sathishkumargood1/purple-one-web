// Average auction rates and average outside-purchase cost per item for a period. View only, printable.
import { S, label } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear, h } from "../core/dom.js";
import { formatCount, formatMoney, formatWeight } from "../core/format.js";
import { dataTable } from "../components/datatable.js";
import { card, reportPage } from "../components/reportpage.js";

const UNITS = { BAG: S.docUnitBag, KG: S.docUnitKg, QUINTAL: S.docUnitQuintal, PIECE: S.docUnitPiece };
const unitOf = (u) => label(UNITS, u, S.noValue);
const perUnit = (paise, unit) => `${formatMoney(paise)} / ${unitOf(unit)}`;

export function mount(container, ctx) {
  clear(container);
  container.append(reportPage({
    ...ctx, title: S.tileRates, mode: "range",
    run: (p) => api.get("/api/v2/enterprise/mandi/reports/average-rates", { signal: ctx.signal, query: { from_date: p.from, to_date: p.to } }).then((r) => r.data),
    draw: (report) => [
      report?.truncated ? h("p", { class: "note-line", text: S.reportTruncated }) : null,
      card(S.ratesAuction, dataTable({
        caption: S.ratesAuction, emptyTitle: S.itemPnlEmpty, emptyHint: S.itemPnlEmptyHint, rows: report?.auction || [],
        columns: [
          { key: "productName", label: S.colProduct, strong: true, render: (r) => r.productName || S.itemFallback },
          { key: "quantity", label: S.colQty, numeric: true, render: (r) => `${formatWeight(r.quantity)} ${unitOf(r.unit)}` },
          { key: "averagePaise", label: S.colAverage, numeric: true, strong: true, render: (r) => perUnit(r.averagePaise, r.unit) },
          { key: "lowestPaise", label: S.colLowest, numeric: true, render: (r) => perUnit(r.lowestPaise, r.unit) },
          { key: "highestPaise", label: S.colHighest, numeric: true, render: (r) => perUnit(r.highestPaise, r.unit) },
          { key: "lots", label: S.colLots, numeric: true, render: (r) => formatCount(r.lots) },
        ],
      })),
      (report?.outside || []).length === 0 ? null : card(S.ratesOutside, dataTable({
        caption: S.ratesOutside, emptyTitle: S.itemPnlEmpty, emptyHint: S.itemPnlEmptyHint, rows: report.outside,
        columns: [
          { key: "productName", label: S.colProduct, strong: true, render: (r) => r.productName || S.itemFallback },
          { key: "quantity", label: S.colQty, numeric: true, render: (r) => `${formatWeight(r.quantity)} ${unitOf(r.unit)}` },
          { key: "averageCostPaise", label: S.ratesCost, numeric: true, strong: true, render: (r) => perUnit(r.averageCostPaise, r.unit) },
          { key: "lots", label: S.colLots, numeric: true, render: (r) => formatCount(r.lots) },
        ],
      })),
    ],
  }));
  return () => clear(container);
}
