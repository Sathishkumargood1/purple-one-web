// Vehicle master list with the soonest document expiry. View only.
import { S, label } from "../core/strings.js";
import * as api from "../core/api.js";
import { formatDay, isIsoDay } from "../core/format.js";
import { listPage, mountPage } from "../components/listpage.js";

export function mount(container, ctx) {
  return mountPage(container, listPage({
    ...ctx, title: S.tileVehicles, emptyTitle: S.vehiclesEmpty, emptyHint: S.vehiclesEmptyHint,
    filters: [
      { kind: "text", name: "search", label: S.filterSearch, hint: S.vehicleSearchHint },
      { kind: "select", name: "active", label: S.filterActive,
        options: [{ value: "true", label: S.activeOnly }, { value: "false", label: S.activeAll }] },
    ],
    columns: [
      { key: "vehicle_number", label: S.colVehicle, strong: true, render: (r) => r.vehicle_number || r.display_name || S.noValue },
      { key: "vehicle_make", label: S.colMake, render: (r) => [r.vehicle_make, r.vehicle_model].filter(Boolean).join(" ") || S.noValue },
      { key: "ownership_type", label: S.colOwnership, render: (r) => label(S.ownershipTypes, r.ownership_type, S.noValue) },
      { key: "driver_name", label: S.colDriver, render: (r) => r.driver_name || S.noValue },
      { key: "vehicle_status", label: S.colStatus, render: (r) => label(S.statusLabels, r.vehicle_status, S.noValue) },
      { key: "next_expiry_date", label: S.colExpiry, render: (r) => (isIsoDay(r.next_expiry_date) ? formatDay(r.next_expiry_date) : S.noValue) },
    ],
    fetchPage: (cursor, v) => api.get("/api/v2/enterprise/vehicles", {
      signal: ctx.signal, query: { limit: 50, cursor: cursor || undefined, search: v.search, active_only: v.active || "true" },
    }),
  }));
}
