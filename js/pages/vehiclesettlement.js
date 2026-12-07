// Vehicle arrival and settlement for one day. Two views: Arrival (vehicle > farmer > item) and Settlement
// (per farmer: count, rent, farmer payable, total). A vehicle is shown by its name. View only, printable.
// The day is read once for every vehicle; the vehicle and view pick-lists only change what is drawn.
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear, h } from "../core/dom.js";
import { formatMoney, formatQty } from "../core/format.js";
import { dataTable } from "../components/datatable.js";
import { expandTable } from "../components/expandtable.js";
import { selectField } from "../components/field.js";
import { card, reportPage } from "../components/reportpage.js";
import { itemLabel, partyLabel, vehicleLabel } from "../components/names.js";

const ALL = "";
const NONE = "-";   // the "no vehicle" choice

export function mount(container, ctx) {
  clear(container);
  const vehicle = selectField({ id: "vs-vehicle", label: S.vsFilterVehicle, options: [{ value: ALL, label: S.vsFilterAll }] });
  const view = selectField({
    id: "vs-view", label: S.vsFilterView,
    options: [{ value: "arrival", label: S.vsViewArrival }, { value: "settlement", label: S.vsViewSettlement }],
  });
  let report = null;
  const host = h("div", {});

  const keyOf = (v) => v.vehicleId ?? NONE;

  function fillVehicles() {
    const keep = vehicle.input.value;
    const options = [{ value: ALL, label: S.vsFilterAll }, ...(report?.vehicles || []).map((v) => ({ value: keyOf(v), label: vehicleLabel(v.vehicleId, v.vehicleName) }))];
    vehicle.input.replaceChildren(...options.map((o) => h("option", { value: o.value, text: o.label })));
    vehicle.input.value = options.some((o) => o.value === keep) ? keep : ALL;
  }

  const rateText = (item) => {
    if (item.ratePaise === null || item.ratePaise === undefined) return S.vsNotSold;
    if (item.rateUnit === "BAG") return S.vsRateBag(formatMoney(item.ratePaise));
    if (item.rateUnit === "KG") return S.vsRateKg(formatMoney(item.ratePaise));
    return formatMoney(item.ratePaise);
  };

  function chosen() {
    const all = report?.vehicles || [];
    return vehicle.input.value === ALL ? all : all.filter((v) => keyOf(v) === vehicle.input.value);
  }

  function arrival(vehicles) {
    const rows = vehicles.map((v) => ({
      kind: "vehicle", label: vehicleLabel(v.vehicleId, v.vehicleName), bags: v.bags, weightKg: v.weightKg, payable: v.settlement?.payablePaise,
      children: (v.farmers || []).map((f) => ({
        kind: "farmer", label: partyLabel(f.farmerName), bags: f.bags, weightKg: f.weightKg, payable: f.settlement?.payablePaise,
        children: (f.items || []).map((i) => ({
          kind: "item", label: itemLabel(i.productName) + (i.grade ? ` (${i.grade})` : ""), bags: i.bags, weightKg: i.weightKg,
          rate: rateText(i), flow: i.flow === "DIRECT" ? S.vsFlowDirect : S.vsFlowAuction,
        })),
      })),
    }));
    return expandTable({
      caption: S.vsViewArrival, emptyTitle: S.vsEmpty, emptyHint: S.vsEmptyHint, rows,
      columns: [
        { key: "label", label: S.colName, strong: true, render: (r) => r.label },
        { key: "qty", label: S.colQty, numeric: true, render: (r) => formatQty(r.bags, r.weightKg) },
        { key: "rate", label: S.vsColRate, numeric: true, render: (r) => (r.kind === "item" ? `${r.rate} - ${r.flow}` : "") },
        { key: "payable", label: S.vsColPayable, numeric: true, render: (r) => (r.kind === "item" ? "" : formatMoney(r.payable)) },
      ],
    });
  }

  function settlement(vehicles) {
    const rows = [];
    const line = (label, bags, weightKg, s, extra = {}) => ({
      label, bags, weightKg, rent: s?.rentPaise, payable: s?.payablePaise, total: s?.totalPaise, ...extra,
    });
    for (const v of vehicles) {
      rows.push({ heading: true, label: vehicleLabel(v.vehicleId, v.vehicleName) });
      for (const f of v.farmers || []) rows.push(line(partyLabel(f.farmerName), f.bags, f.weightKg, f.settlement));
      if (vehicles.length > 1) rows.push(line(S.pnlTotals, v.bags, v.weightKg, v.settlement, { total_row: true }));
    }
    if (rows.length) {
      const g = vehicles.reduce((a, v) => ({
        bags: a.bags + (v.bags || 0), kg: a.kg + (v.weightKg || 0), rent: a.rent + (v.settlement?.rentPaise || 0),
        payable: a.payable + (v.settlement?.payablePaise || 0), total: a.total + (v.settlement?.totalPaise || 0),
      }), { bags: 0, kg: 0, rent: 0, payable: 0, total: 0 });
      rows.push({ label: S.vsGrandTotal, bags: g.bags, weightKg: g.kg, rent: g.rent, payable: g.payable, total: g.total, grand: true });
    }
    return dataTable({
      caption: S.vsViewSettlement, emptyTitle: S.vsEmpty, emptyHint: S.vsEmptyHint, rows,
      columns: [
        { key: "label", label: S.vsColFarmer, strong: true, render: (r) => r.label },
        { key: "qty", label: S.vsColCount, numeric: true, render: (r) => (r.heading ? "" : formatQty(r.bags, r.weightKg)) },
        { key: "rent", label: S.vsColRent, numeric: true, render: (r) => (r.heading ? "" : formatMoney(r.rent)) },
        { key: "payable", label: S.vsColPayable, numeric: true, render: (r) => (r.heading ? "" : formatMoney(r.payable)) },
        { key: "total", label: S.vsColTotal, numeric: true, strong: true, render: (r) => (r.heading ? "" : formatMoney(r.total)) },
      ],
    });
  }

  function drawHost() {
    clear(host);
    const vehicles = chosen();
    host.append(card(view.input.value === "arrival" ? S.vsViewArrival : S.vsViewSettlement,
      report?.truncated ? h("p", { class: "note-line", text: S.reportTruncated }) : null,
      view.input.value === "arrival" ? arrival(vehicles) : settlement(vehicles),
      vehicles.length ? h("p", { class: "note-line", text: S.vsNote }) : null));
  }
  vehicle.input.addEventListener("change", drawHost);
  view.input.addEventListener("change", drawHost);

  container.append(reportPage({
    ...ctx, title: S.tileVehicleSettlement, mode: "day", filters: [vehicle, view],
    run: (p) => api.get("/api/v2/enterprise/mandi/reports/vehicle-settlement", { signal: ctx.signal, query: { date: p.day } }).then((r) => r.data),
    draw: (data) => {
      report = data;
      fillVehicles();
      drawHost();
      return [host];
    },
  }));
  return () => clear(container);
}
