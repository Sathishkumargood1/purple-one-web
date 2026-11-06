// The ONLY place that formats money, dates and times.
// Money arrives as integer paise; all math here is integer math (no floats on money).
import { S } from "./strings.js";

const RUPEE_SIGN = "₹";
const INDIAN_GROUPING = new Intl.NumberFormat("en-IN");
const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const TIME_FORMAT = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

/**
 * 123456 -> "₹1,234.56"; -50 -> "-₹0.50".
 * @param {number|null|undefined} paise integer paise
 * @returns {string}
 */
export function formatMoney(paise) {
  if (!Number.isSafeInteger(paise)) return S.noValue;
  const negative = paise < 0;
  const absolute = Math.abs(paise);
  const rupees = Math.trunc(absolute / 100);
  const rest = absolute % 100;
  return `${negative ? "-" : ""}${RUPEE_SIGN}${INDIAN_GROUPING.format(rupees)}.${String(rest).padStart(2, "0")}`;
}

/**
 * "2026-11-06T10:42:00Z" -> "06 Nov 2026".
 * @param {string|Date|null|undefined} value
 */
export function formatDate(value) {
  const date = toDate(value);
  return date ? DATE_FORMAT.format(date) : S.noValue;
}

/** "2026-11-06T10:42:00Z" -> "4:12 pm" in the browser's local time. */
export function formatTime(value) {
  const date = toDate(value);
  return date ? TIME_FORMAT.format(date) : S.noValue;
}

/** @returns {Date|null} */
function toDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
