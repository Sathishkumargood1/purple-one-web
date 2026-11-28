// Bills list: search and filters, 50 at a time with "Load more". View only; a bill opens in its own page.
import { h, clear } from "../core/dom.js";
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { alertDialog } from "../core/dialog.js";
import { isIsoDay, istStartOf, nextIsoDay } from "../core/format.js";
import { textField, selectField, dateField } from "../components/field.js";
import { pagedTable } from "../components/paged.js";
import { billColumns } from "../components/billcells.js";

const PAGE_SIZE = 50;
const PAYMENTS = ["CASH", "UPI", "BANK", "PAY_LATER"];
const PAYMENT_LABELS = { CASH: "payCash", UPI: "payUpi", BANK: "payBank", PAY_LATER: "payLater" };

/**
 * @param {HTMLElement} container
 * @param {{signal: AbortSignal, query: URLSearchParams}} ctx
 * @returns {() => void} destroy
 */
export function mount(container, ctx) {
  const { signal, query } = ctx;
  const startFrom = isIsoDay(query.get("from")) ? query.get("from") : "";
  const startTo = isIsoDay(query.get("to")) ? query.get("to") : "";

  const search = textField({ id: "bills-q", label: S.filterSearch, placeholder: S.filterSearchHint, maxlength: 60 });
  const type = selectField({
    id: "bills-type", label: S.filterType,
    options: [{ value: "", label: S.filterAll }, ...Object.keys(S.billTypes).map((code) => ({ value: code, label: S.billTypes[code] }))],
    value: query.get("type") || "",
  });
  const payment = selectField({
    id: "bills-pay", label: S.filterPayment,
    options: [{ value: "", label: S.filterAll }, ...PAYMENTS.map((code) => ({ value: code, label: S[PAYMENT_LABELS[code]] }))],
    value: query.get("pay") || "",
  });
  const from = dateField({ id: "bills-from", label: S.filterFrom, value: startFrom });
  const to = dateField({ id: "bills-to", label: S.filterTo, value: startTo });

  // The values of the filters at the moment "Show" was pressed; "Load more" keeps using these, not what is typed since.
  let applied = readFilters();

  const list = pagedTable({
    columns: billColumns(), caption: S.billsTitle, emptyTitle: S.billsEmpty, emptyHint: S.billsEmptyHint, signal,
    fetchPage: (cursor) => api.get("/api/v2/enterprise/mandi/bills", {
      signal,
      query: {
        limit: PAGE_SIZE, cursor: cursor || undefined, q: applied.q, bill_type: applied.type, payment: applied.payment,
        since: istStartOf(applied.from), until: istStartOf(nextIsoDay(applied.to)),
      },
    }),
  });

  const form = h("form", { class: "card filters", novalidate: "", on: { submit: onSubmit } },
    search.element, type.element, payment.element, from.element, to.element,
    h("div", { class: "filters__actions" },
      h("button", { type: "submit", class: "btn btn--primary", text: S.filterApply }),
      h("button", { type: "button", class: "btn btn--secondary", text: S.filterClear, on: { click: onClear } })),
  );

  clear(container);
  container.append(h("div", { class: "page" }, form, h("section", { class: "card", "aria-label": S.billsTitle }, list.element)));
  list.reload();
  return () => clear(container);

  function readFilters() {
    return {
      q: search.input.value.trim(), type: type.input.value, payment: payment.input.value,
      from: from.input.value, to: to.input.value,
    };
  }

  async function onSubmit(event) {
    event.preventDefault();
    const next = readFilters();
    if (next.from && next.to && next.from > next.to) {
      await alertDialog(S.filterDateOrder, { title: S.errorTitle });
      return;
    }
    applied = next;
    list.reload();
  }

  function onClear() {
    search.input.value = "";
    type.input.value = "";
    payment.input.value = "";
    from.input.value = "";
    to.input.value = "";
    applied = readFilters();
    list.reload();
  }
}
