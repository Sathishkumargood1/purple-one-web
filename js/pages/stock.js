// Open stock: goods taken over and not sold yet, with how old each lot is. View only, printable.
// This server list sends its cursor inside the answer (nextCursor), so it is read from there.
import { S, label } from "../core/strings.js";
import * as api from "../core/api.js";
import { h } from "../core/dom.js";
import { formatCount, formatDay, formatMoney, formatWeight, isIsoDay } from "../core/format.js";
import { figure } from "../components/reportpage.js";
import { listPage, mountPage } from "../components/listpage.js";

const AGING = ["3", "7", "15", "30"];
const UNITS = { BAG: S.docUnitBag, KG: S.docUnitKg };

export function mount(container, ctx) {
  const kpiHost = h("section", { class: "card", "aria-label": S.tileStock });
  kpiHost.hidden = true;
  const unit = (r) => label(UNITS, r.rateUnit, S.noValue);
  return mountPage(container, listPage({
    ...ctx, title: S.tileStock, emptyTitle: S.stockEmpty, emptyHint: S.stockEmptyHint, above: kpiHost,
    filters: [{ kind: "select", name: "aging", label: S.stockAgingFilter, value: "7",
      options: AGING.map((d) => ({ value: d, label: `${d} ${S.colDays}` })) }],
    columns: [
      { key: "productName", label: S.colProduct, strong: true, render: (r) => `${r.productName || S.itemFallback}${r.grade ? ` (${r.grade})` : ""}` },
      { key: "farmerName", label: S.colFarmer, render: (r) => r.farmerName || S.noValue },
      { key: "takeoverDate", label: S.colTakeover, render: (r) => (isIsoDay(r.takeoverDate) ? formatDay(r.takeoverDate) : S.noValue) },
      { key: "ageDays", label: S.colAge, numeric: true, render: (r) => h("span", {}, `${r.ageDays} ${S.colDays}`, r.aged ? h("span", { class: "chip chip--warn", text: S.stockAged }) : null) },
      { key: "remainingQty", label: S.colRemaining, numeric: true, strong: true, render: (r) => `${formatWeight(r.remainingQty)} ${unit(r)}` },
      { key: "unitCostPaise", label: S.colRate0, numeric: true, render: (r) => `${formatMoney(r.unitCostPaise)} / ${unit(r)}` },
      { key: "tiedUpValuePaise", label: S.colValue, numeric: true, render: (r) => formatMoney(r.tiedUpValuePaise) },
      { key: "godownName", label: S.colGodown, render: (r) => r.godownName || S.noValue },
      { key: "farmerUnsettled", label: S.colStatus, render: (r) => (r.farmerUnsettled ? h("span", { class: "chip chip--warn", text: S.stockUnsettled }) : "") },
    ],
    fetchPage: async (cursor, values) => {
      const { data } = await api.get("/api/v2/enterprise/mandi/stock/open", {
        signal: ctx.signal, query: { agingDays: values.aging || "7", limit: 100, cursor: cursor || undefined },
      });
      if (!cursor) {
        const k = data?.kpis || {};
        kpiHost.replaceChildren(h("div", { class: "kv" },
          figure(S.stockKpiPositions, formatCount(k.openPositions)), figure(S.stockKpiValue, formatMoney(k.tiedUpValuePaise)),
          figure(S.stockKpiAged, formatCount(k.agedCount)), figure(S.stockKpiUnsettled, formatCount(k.unsettledCount))));
        kpiHost.hidden = false;
      }
      return { data: data?.rows || [], nextCursor: data?.nextCursor || null };
    },
  }));
}
