// Daily sungam (market fee taken from farmers) for a period: overall or by vehicle, item or farmer, with filters.
// Rows open into their items. Fee on a farmer bill that is not made yet is counted and marked Pending. Printable.
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear, h } from "../core/dom.js";
import { formatMoney, formatQty } from "../core/format.js";
import { expandTable } from "../components/expandtable.js";
import { selectField } from "../components/field.js";
import { card, figure, reportPage } from "../components/reportpage.js";
import { itemLabel, partyLabel, vehicleLabel } from "../components/names.js";

const PATH = "/api/v2/enterprise/mandi/reports/daily-sungam";
const ALL = "";
const NONE = "-";   // vehicle filter value for "no vehicle"

export function mount(container, ctx) {
  clear(container);
  const group = selectField({
    id: "sg-group", label: S.sgFilterGroup,
    options: [
      { value: "overall", label: S.sgGroupOverall }, { value: "vehicle", label: S.sgGroupVehicle },
      { value: "item", label: S.sgGroupItem }, { value: "farmer", label: S.sgGroupFarmer },
    ],
  });
  const vehicle = selectField({ id: "sg-vehicle", label: S.sgFilterVehicle, options: [{ value: ALL, label: S.sgFilterAll }] });
  const item = selectField({ id: "sg-item", label: S.sgFilterItem, options: [{ value: ALL, label: S.sgFilterAll }] });
  const farmer = selectField({ id: "sg-farmer", label: S.sgFilterFarmer, options: [{ value: ALL, label: S.sgFilterAll }] });

  const fill = (field, options) => {
    const keep = field.input.value;
    const all = [{ value: ALL, label: S.sgFilterAll }, ...options];
    field.input.replaceChildren(...all.map((o) => h("option", { value: o.value, text: o.label })));
    field.input.value = all.some((o) => o.value === keep) ? keep : ALL;
  };

  const rateText = (r) => {
    if (!r) return "";
    if (r.type === "PERCENTAGE") return S.sgRatePercent(r.value);
    if (r.type === "FLAT_AMOUNT") return r.basis === "KG" ? S.sgRateFlatKg(r.value) : S.sgRateFlatBag(r.value);
    if (r.type === "MIXED") return S.sgRateMixed;
    return "";
  };

  const titleOf = (g, by) => {
    if (by === "overall") return S.sgOverallRow;
    if (by === "vehicle") return vehicleLabel(g.key, g.name);
    if (by === "item") return itemLabel(g.name);
    return partyLabel(g.name);
  };

  /** One request per pick-list, without filters, so the lists show everything in the period. */
  const options = (by, p) => api.get(PATH, { signal: ctx.signal, query: { from_date: p.from, to_date: p.to, group: by } }).then((r) => r.data?.groups || []);

  container.append(reportPage({
    ...ctx, title: S.tileDailySungam, mode: "range", filters: [group, vehicle, item, farmer],
    run: async (p) => {
      const query = { from_date: p.from, to_date: p.to, group: group.input.value };
      if (vehicle.input.value) query.vehicle_id = vehicle.input.value;
      if (item.input.value) query.product_id = item.input.value;
      if (farmer.input.value) query.farmer_id = farmer.input.value;
      const [main, vs, is, fs] = await Promise.all([
        api.get(PATH, { signal: ctx.signal, query }).then((r) => r.data), options("vehicle", p), options("item", p), options("farmer", p),
      ]);
      return { main, vs, is, fs };
    },
    draw: ({ main, vs, is, fs }) => {
      fill(vehicle, vs.map((g) => ({ value: g.key ?? NONE, label: vehicleLabel(g.key ?? NONE, g.name) })));
      fill(item, is.filter((g) => g.key).map((g) => ({ value: g.key, label: itemLabel(g.name) })));
      fill(farmer, fs.filter((g) => g.key).map((g) => ({ value: g.key, label: partyLabel(g.name) })));
      const by = main?.group || "overall";
      const t = main?.total || {};
      const rows = (main?.groups || []).map((g) => ({
        label: titleOf(g, by), bags: g.bags, weightKg: g.weightKg, rate: g.rate, sungam: g.sungamPaise, pending: g.pendingPaise,
        children: (g.details || []).map((d) => ({
          label: itemLabel(d.productName), bags: d.bags, weightKg: d.weightKg, rate: d.rate, sungam: d.sungamPaise, pending: d.pendingPaise,
        })),
      }));
      if (rows.length) rows.push({ label: S.pnlTotals, bags: t.bags, weightKg: t.weightKg, rate: null, sungam: t.sungamPaise, pending: t.pendingPaise, isTotal: true });
      const pendingCell = (r) => (r.pending > 0 ? formatMoney(r.pending) : "");
      return [card(S.tileDailySungam,
        h("div", { class: "kv" },
          figure(S.sgTotal, formatMoney(t.sungamPaise)), figure(S.colQty, formatQty(t.bags, t.weightKg)),
          t.pendingPaise > 0 ? figure(S.sgPending, formatMoney(t.pendingPaise)) : null),
        main?.truncated ? h("p", { class: "note-line", text: S.reportTruncated }) : null,
        expandTable({
          caption: S.tileDailySungam, emptyTitle: S.sgEmpty, emptyHint: S.sgEmptyHint, rows,
          columns: [
            { key: "label", label: S.colName, strong: true, render: (r) => r.label },
            { key: "qty", label: S.colQty, numeric: true, render: (r) => formatQty(r.bags, r.weightKg) },
            { key: "rate", label: S.sgColRate, numeric: true, render: (r) => rateText(r.rate) },
            { key: "pending", label: S.sgColPending, numeric: true, render: pendingCell },
            { key: "sungam", label: S.sgColSungam, numeric: true, strong: true, render: (r) => formatMoney(r.sungam) },
          ],
        }))];
    },
  }));
  return () => clear(container);
}
