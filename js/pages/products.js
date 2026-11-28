// Product master list. View only. Prices and costs are not shown here: the server sends list prices as decimal
// rupees, and the viewer shows money only as exact paise.
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { formatRateBp } from "../core/format.js";
import { listPage, mountPage } from "../components/listpage.js";

export function mount(container, ctx) {
  return mountPage(container, listPage({
    ...ctx, title: S.tileProducts, emptyTitle: S.productsEmpty, emptyHint: S.productsEmptyHint,
    filters: [{ kind: "select", name: "active", label: S.filterActive,
      options: [{ value: "true", label: S.activeOnly }, { value: "false", label: S.activeAll }] }],
    columns: [
      { key: "product_name", label: S.colName, strong: true, render: (r) => r.product_name || S.itemFallback },
      { key: "category", label: S.colCategory2, render: (r) => r.category || S.noValue },
      { key: "unit_of_measure", label: S.colUnit, render: (r) => r.unit_of_measure || S.noValue },
      { key: "tax_rate", label: S.colTax, numeric: true,
        render: (r) => (Number.isFinite(r.tax_rate) ? formatRateBp(Math.round(r.tax_rate * 100)) : S.noValue) },
      { key: "is_active", label: S.colActive, render: (r) => (r.is_active ? S.yes : S.no) },
    ],
    fetchPage: (cursor, v) => api.get("/api/v2/enterprise/products", {
      signal: ctx.signal, query: { limit: 50, cursor: cursor || undefined, active_only: v.active || "true" },
    }),
  }));
}
