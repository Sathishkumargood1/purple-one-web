// Item rate card: what customers paid per item (lowest, highest, weighted average), for goods that arrived in the
// period. Sort by top selling, highest value or A to Z. Rows open into every rate the item sold at. Printable.
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear, h } from "../core/dom.js";
import { formatCount, formatMoney, formatQty } from "../core/format.js";
import { expandTable } from "../components/expandtable.js";
import { selectField } from "../components/field.js";
import { card, figure, reportPage } from "../components/reportpage.js";
import { itemLabel } from "../components/names.js";

/** Quantity in the unit the rates are per (bags or kg). */
const unitQty = (unit, quantity) => (unit === "KG" ? formatQty(0, quantity) : formatQty(Math.round(quantity), 0));
const perUnit = (unit, paise) => (unit === "KG" ? S.vsRateKg(formatMoney(paise)) : S.vsRateBag(formatMoney(paise)));

export function mount(container, ctx) {
  clear(container);
  const sort = selectField({
    id: "rc-sort", label: S.rcFilterSort,
    options: [{ value: "top", label: S.rcSortTop }, { value: "value", label: S.rcSortValue }, { value: "alpha", label: S.rcSortAlpha }],
  });
  const topCard = (name, c, byValue) => (c
    ? figure(name, `${itemLabel(c.productName)} - ${byValue ? formatMoney(c.valuePaise) : unitQty(c.unit, c.quantity)}`)
    : null);

  container.append(reportPage({
    ...ctx, title: S.tileRateCard, mode: "range", filters: [sort],
    run: (p) => api.get("/api/v2/enterprise/mandi/reports/rate-card", {
      signal: ctx.signal, query: { from_date: p.from, to_date: p.to, sort: sort.input.value },
    }).then((r) => r.data),
    draw: (report) => {
      const rows = (report?.items || []).map((i) => ({
        label: itemLabel(i.productName), unit: i.unit, quantity: i.quantity, low: i.lowestPaise, high: i.highestPaise,
        avg: i.averagePaise, value: i.valuePaise,
        children: (i.rates || []).length > 1 ? i.rates.map((r) => ({
          label: perUnit(i.unit, r.ratePaise), unit: i.unit, quantity: r.quantity, value: r.valuePaise, lots: r.lots, line: true,
        })) : [],
      }));
      return [card(S.tileRateCard,
        h("div", { class: "kv" },
          topCard(S.rcTopSelling, report?.topSelling, false), topCard(S.rcTopValue, report?.topRevenue, true),
          figure(S.rcTotalValue, formatMoney(report?.totalValuePaise))),
        report?.truncated ? h("p", { class: "note-line", text: S.reportTruncated }) : null,
        expandTable({
          caption: S.tileRateCard, emptyTitle: S.rcEmpty, emptyHint: S.rcEmptyHint, rows,
          columns: [
            { key: "label", label: S.colProduct, strong: true, render: (r) => r.label },
            { key: "qty", label: S.rcColSold, numeric: true, render: (r) => unitQty(r.unit, r.quantity) },
            { key: "low", label: S.rcColLowest, numeric: true, render: (r) => (r.line ? "" : perUnit(r.unit, r.low)) },
            { key: "high", label: S.rcColHighest, numeric: true, render: (r) => (r.line ? "" : perUnit(r.unit, r.high)) },
            { key: "avg", label: S.rcColAverage, numeric: true, render: (r) => (r.line ? "" : perUnit(r.unit, r.avg)) },
            { key: "lots", label: S.rcColLots, numeric: true, render: (r) => (r.line ? formatCount(r.lots) : "") },
            { key: "value", label: S.colValue, numeric: true, strong: true, render: (r) => formatMoney(r.value) },
          ],
        }),
        rows.length ? h("p", { class: "note-line", text: S.rcNote }) : null)];
    },
  }));
  return () => clear(container);
}
