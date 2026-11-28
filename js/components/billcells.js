// The bill columns shared by the dashboard and the bills list, so a bill looks the same everywhere.
import { h } from "../core/dom.js";
import { S, label } from "../core/strings.js";
import { formatDate, formatMoney } from "../core/format.js";

const BILL_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** @returns {boolean} true for a bill id the server accepts in a path (a dashed UUID) */
export function isBillId(value) {
  return BILL_ID.test(String(value || ""));
}

/** Bill number as a link to the bill (when the id is a proper id), plain text otherwise. */
function numberCell(bill) {
  const text = bill.billNumber || S.noValue;
  if (!isBillId(bill.billId)) return text;
  return h("a", { class: "link-strong", href: `#/bill?id=${bill.billId}`, "aria-label": `${S.openBill} ${text}`, text });
}

export function statusChip(bill) {
  if (bill.cancelled) return h("span", { class: "chip chip--bad", text: S.statusCancelled });
  if (bill.paymentIntent === "PAID") return h("span", { class: "chip chip--ok", text: S.statusPaid });
  if (bill.paymentIntent === "PENDING") return h("span", { class: "chip chip--warn", text: S.statusPending });
  return h("span", { class: "chip chip--neutral", text: S.statusCredit });
}

/** @returns {import("./datatable.js").Column[]} */
export function billColumns() {
  return [
    { key: "billNumber", label: S.colBillNo, strong: true, render: numberCell },
    { key: "partyName", label: S.colParty, render: (bill) => bill.partyName || S.partyUnknown },
    { key: "billType", label: S.colType, render: (bill) => label(S.billTypes, bill.billType, S.billTypeOther) },
    { key: "totalPaise", label: S.colAmount, numeric: true, strong: true, render: (bill) => formatMoney(bill.totalPaise) },
    { key: "createdAt", label: S.colDate, render: (bill) => formatDate(bill.createdAt) },
    { key: "status", label: S.colStatus, render: statusChip },
  ];
}
