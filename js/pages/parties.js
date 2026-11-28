// Party master list (customers, farmers, suppliers). View only. The detail record (PAN, bank) is not shown on the web,
// and balances are on the Party balances page, where they come as exact paise.
import { S, label } from "../core/strings.js";
import * as api from "../core/api.js";
import { listPage, mountPage } from "../components/listpage.js";

export function mount(container, ctx) {
  return mountPage(container, listPage({
    ...ctx, title: S.tileParties, emptyTitle: S.partiesEmpty, emptyHint: S.partiesEmptyHint,
    filters: [
      { kind: "text", name: "search", label: S.filterSearch, hint: S.searchHint },
      { kind: "select", name: "type", label: S.filterPartyType,
        options: [{ value: "", label: S.filterAll }, ...Object.keys(S.partyTypes).map((c) => ({ value: c, label: S.partyTypes[c] }))] },
      { kind: "select", name: "active", label: S.filterActive,
        options: [{ value: "true", label: S.activeOnly }, { value: "false", label: S.activeAll }] },
    ],
    columns: [
      { key: "party_name", label: S.colName, strong: true, render: (r) => r.party_name || S.partyUnknown },
      { key: "party_type", label: S.colType, render: (r) => label(S.partyTypes, r.party_type, S.noValue) },
      { key: "phone", label: S.colPhone, render: (r) => r.phone || S.noValue },
      { key: "city", label: S.colCity, render: (r) => r.city || S.noValue },
      { key: "party_code", label: S.colCode, render: (r) => r.party_code || S.noValue },
      { key: "is_active", label: S.colActive, render: (r) => (r.is_active ? S.yes : S.no) },
    ],
    fetchPage: (cursor, v) => api.get("/api/v2/enterprise/parties", {
      signal: ctx.signal,
      query: { limit: 50, cursor: cursor || undefined, search: v.search, party_type: v.type, active_only: v.active || "true" },
    }),
  }));
}
