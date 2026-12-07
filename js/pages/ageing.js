// Customer ageing: what each customer owes and how old it is. View only, printable.
// 07-Dec-2026 (Credit Aging): age group, search and sort work on the rows already loaded (nothing more is asked of the
// server); last payment and oldest due date are shown; a due older than 15 days is marked.
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { clear, h } from "../core/dom.js";
import { formatDay, formatMoney, isIsoDay } from "../core/format.js";
import { dataTable } from "../components/datatable.js";
import { selectField, textField } from "../components/field.js";
import { card, figure, reportPage } from "../components/reportpage.js";

const BUCKET_FIELD = Object.freeze({ b07: "bucket0to7Paise", b815: "bucket8to15Paise", b1630: "bucket16to30Paise", b30: "bucket31PlusPaise" });

export function mount(container, ctx) {
  clear(container);
  const search = textField({ id: "ag-search", label: S.agSearchLabel, placeholder: S.agSearchHint, maxlength: 60, autocomplete: "off" });
  const bucket = selectField({
    id: "ag-bucket", label: S.agFilterBucket,
    options: [
      { value: "all", label: S.agBucketAll }, { value: "b07", label: S.agBucket07 }, { value: "b815", label: S.agBucket815 },
      { value: "b1630", label: S.agBucket1630 }, { value: "b30", label: S.agBucket30 },
    ],
  });
  const sort = selectField({
    id: "ag-sort", label: S.agFilterSort,
    options: [{ value: "balance", label: S.agSortBalance }, { value: "due", label: S.agSortDue }],
  });
  let report = null;
  const host = h("div", {});

  /** Age group, then search (name or phone digits), then sort. Unknown due dates go last. */
  function refine(rows) {
    const q = search.input.value.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    const field = BUCKET_FIELD[bucket.input.value];
    const kept = rows.filter((r) => (!field || r[field] > 0)
      && (!q || (r.partyName || "").toLowerCase().includes(q) || (digits && (r.phone || "").replace(/\D/g, "").includes(digits))));
    const name = (r) => (r.partyName || "").toLowerCase();
    if (sort.input.value === "due") {
      const due = (r) => (isIsoDay(r.oldestDueDate) ? r.oldestDueDate : "9999-99-99");
      return kept.sort((a, b) => (due(a) < due(b) ? -1 : due(a) > due(b) ? 1 : b.balancePaise - a.balancePaise || (name(a) < name(b) ? -1 : 1)));
    }
    return kept.sort((a, b) => b.balancePaise - a.balancePaise || (name(a) < name(b) ? -1 : 1));
  }

  function drawHost() {
    clear(host);
    if (!report) return;
    const t = report.totals || {};
    const rows = refine([...(report.rows || [])]);
    host.append(card(S.tileAgeing,
      h("div", { class: "kv" },
        figure(S.ageingTitleTotal, formatMoney(t.totalPaise)), figure(S.colBucket1, formatMoney(t.bucket0to7Paise)),
        figure(S.agBucket815, formatMoney(t.bucket8to15Paise)), figure(S.agBucket1630, formatMoney(t.bucket16to30Paise)),
        figure(S.colBucket3, formatMoney(t.bucket31PlusPaise)), figure(S.agTotalOver15, formatMoney(t.overdue15Paise)),
        figure(S.colOverdue, formatMoney(t.overduePaise))),
      isIsoDay(report.asOf) ? h("p", { class: "note-line", text: formatDay(report.asOf) }) : null,
      report.truncated ? h("p", { class: "note-line", text: S.reportTruncated }) : null,
      dataTable({
        caption: S.tileAgeing, emptyTitle: S.ageingEmpty, emptyHint: S.ageingEmptyHint, rows,
        columns: [
          { key: "partyName", label: S.colParty, strong: true, render: (r) => r.partyName || S.partyUnknown },
          { key: "phone", label: S.colPhone, render: (r) => r.phone || S.noValue },
          { key: "balancePaise", label: S.colDue, numeric: true, strong: true, render: (r) => formatMoney(r.balancePaise) },
          { key: "b1", label: S.colBucket1, numeric: true, render: (r) => formatMoney(r.bucket0to7Paise) },
          { key: "b2", label: S.agBucket815, numeric: true, render: (r) => formatMoney(r.bucket8to15Paise) },
          { key: "b3", label: S.agBucket1630, numeric: true, render: (r) => formatMoney(r.bucket16to30Paise) },
          { key: "b4", label: S.colBucket3, numeric: true, render: (r) => formatMoney(r.bucket31PlusPaise) },
          { key: "oldestDays", label: S.colOldest, numeric: true, render: (r) => `${r.oldestDays} ${S.colDays}` },
          { key: "oldestDue", label: S.agColOldestDue, render: (r) => (isIsoDay(r.oldestDueDate) ? formatDay(r.oldestDueDate) : S.noValue) },
          { key: "lastPay", label: S.agColLastPayment, render: (r) => (isIsoDay(r.lastPaymentDate)
            ? `${formatDay(r.lastPaymentDate)} - ${formatMoney(r.lastPaymentPaise)}` : S.agNoPayment) },
          { key: "overdue", label: S.colStatus, render: (r) => h("span", {},
            r.overdue15 ? h("span", { class: "chip chip--warn", text: S.agOver15 }) : null,
            r.overdue ? h("span", { class: "chip chip--bad", text: S.colOverdue }) : null) },
        ],
      })));
  }
  search.input.addEventListener("input", drawHost);
  bucket.input.addEventListener("change", drawHost);
  sort.input.addEventListener("change", drawHost);

  container.append(reportPage({
    ...ctx, title: S.tileAgeing, mode: "none", filters: [search, bucket, sort],
    run: () => api.get("/api/v2/enterprise/mandi/ageing", { signal: ctx.signal }).then((r) => r.data),
    draw: (data) => {
      report = data;
      drawHost();
      return [host];
    },
  }));
  return () => clear(container);
}
