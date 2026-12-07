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

const WEIGHT_FORMAT = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });

/** 12.5 -> "12.5". Weight in kilograms (not money, so a plain number is fine). */
export function formatWeight(kg) {
  return Number.isFinite(kg) ? WEIGHT_FORMAT.format(kg) : S.noValue;
}

/** Whole number with Indian grouping, e.g. a bag count. */
export function formatCount(value) {
  return Number.isSafeInteger(value) ? INDIAN_GROUPING.format(value) : S.noValue;
}

/** 1250 basis points -> "12.5%". Tax rates are stored in basis points (integer). */
export function formatRateBp(bp) {
  return Number.isSafeInteger(bp) ? `${WEIGHT_FORMAT.format(bp / 100)}%` : S.noValue;
}

/** Today (or any Date) as "yyyy-mm-dd" in the browser's local day, the form a date input uses. */
export function isoDay(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar day written as "yyyy-mm-dd". */
export function isIsoDay(value) {
  const match = ISO_DAY.exec(String(value || ""));
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** "2026-11-30" -> "2026-12-01". Returns "" for a value that is not a day. */
export function nextIsoDay(value) {
  if (!isIsoDay(value)) return "";
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

/** "2026-11-06" -> "06 Nov 2026" (a business day, no time zone shift). */
export function formatDay(value) {
  if (!isIsoDay(value)) return S.noValue;
  const [year, month, day] = value.split("-").map(Number);
  return DATE_FORMAT.format(new Date(year, month - 1, day));
}

/** Start of an Indian business day as a moment the server understands: "2026-11-06T00:00:00+05:30". */
export function istStartOf(value) {
  return isIsoDay(value) ? `${value}T00:00:00+05:30` : "";
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function wordsBelowThousand(n) {
  const parts = [];
  if (n >= 100) { parts.push(`${ONES[Math.trunc(n / 100)]} Hundred`); n %= 100; }
  if (n >= 20) { parts.push(TENS[Math.trunc(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : "")); }
  else if (n > 0) { parts.push(ONES[n]); }
  return parts.join(" ");
}

/** Whole rupees in the Indian system: crore, lakh, thousand. */
function rupeeWords(rupees) {
  if (rupees === 0) return S.zeroWord;
  const units = [[10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"]];
  const parts = [];
  let rest = rupees;
  for (const [size, name] of units) {
    const count = Math.trunc(rest / size);
    if (count > 0) {
      parts.push(`${rupeeWords(count)} ${name}`);
      rest %= size;
    }
  }
  if (rest > 0) parts.push(wordsBelowThousand(rest));
  return parts.join(" ");
}

/** 123456 paise -> "Rupees One Thousand Two Hundred Thirty Four and Fifty Six Paise only". Integer math only. */
export function amountInWords(paise) {
  if (!Number.isSafeInteger(paise)) return S.noValue;
  const absolute = Math.abs(paise);
  const rupees = Math.trunc(absolute / 100);
  const rest = absolute % 100;
  let text = `${S.rupeesOnly} ${rupeeWords(rupees)}`;
  if (rest > 0) text += ` and ${wordsBelowThousand(rest)} ${S.paiseWord}`;
  return `${text} ${S.onlyWord}`;
}

/** Bags and kilograms are never added together: "5 bags", "120 kg" or "5 bags + 120 kg". */
export function formatQty(bags, kg) {
  const hasBags = Number.isSafeInteger(bags) && bags > 0;
  const hasKg = Number.isFinite(kg) && kg > 0;
  if (hasBags && hasKg) return S.qtyJoin(S.qtyBags(bags), S.qtyKg(formatWeight(kg)));
  if (hasBags) return S.qtyBags(bags);
  if (hasKg) return S.qtyKg(formatWeight(kg));
  return "0";
}
