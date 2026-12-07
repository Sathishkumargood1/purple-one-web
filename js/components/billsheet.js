// Builds the printable bill (the same content the phone prints) from a stored bill snapshot.
// Everything on the sheet was saved on the bill when it was made (bill.printInfo, GST snapshot); only an old bill
// without those uses the current product names and shop profile.
// A copy printed from the web is always marked "Duplicate". Text only, never markup.
import { h } from "../core/dom.js";
import { S, label } from "../core/strings.js";
import { amountInWords, formatCount, formatDate, formatMoney, formatRateBp, formatWeight } from "../core/format.js";

export const PAPERS = Object.freeze(["a4", "w80", "w58"]);

const FARMER_TYPES = new Set(["FARMER_SETTLEMENT", "OUTSIDE_PURCHASE"]);
const CUSTOMER_TYPES = new Set(["CUSTOMER_SALE", "CRATE_RENT", "OUTSIDE_SALE"]);
const UNIT_NAMES = { BAG: S.docUnitBag, KG: S.docUnitKg, QUINTAL: S.docUnitQuintal, PIECE: S.docUnitPiece };

/**
 * @param {{bill: any, shop: any, names: Record<string, string>, paper: "a4"|"w80"|"w58"}} options
 * @returns {HTMLElement}
 */
export function buildBillSheet({ bill, shop, names, paper }) {
  const farmer = FARMER_TYPES.has(bill.billType);
  const customer = CUSTOMER_TYPES.has(bill.billType);
  const detail = bill.taxDetail || null;
  const saved = bill.printInfo || null;
  const printShop = saved?.shop ? savedShop(saved.shop) : shop;
  const supplier = detail?.supplierSnapshot || null;
  const buyer = detail?.buyerSnapshot || null;
  const hasTax = Boolean(bill.taxDocumentType || detail?.documentType);
  const rows = lineRows(bill, { ...names, ...(saved?.products || {}) });
  const wide = paper === "a4";

  const sheet = h("article", { class: `sheet sheet--${paper}`, "aria-label": S.billViewTitle },
    h("div", { class: "sheet__watermark", "aria-hidden": "true", text: bill.cancelled ? S.docCancelled : S.docDuplicate }),
    shopHeader(supplier, printShop),
    h("p", { class: "sheet__title", text: titleOf(bill, hasTax, detail) }),
    marks(bill),
    metaBlock(bill, buyer, detail),
    itemsTable(rows, { farmer, wide, hasTax }),
    totalsBlock(bill, rows, { farmer, customer, hasTax }),
    h("p", { class: "sheet__words", text: `${S.docInWords}: ${amountInWords(bill.totalPaise)}` }),
    cratesBlock(bill),
    taxSummaryBlock(detail, wide),
    accountBlock(bill),
    h("div", { class: "sheet__foot" },
      h("span", { text: S.docThanks }),
      h("span", { class: "sheet__sign", text: S.docSignature })),
  );
  return sheet;
}

/** The shop saved on the bill, in the field names of the shop profile. */
function savedShop(s) {
  return {
    shop_name: s.shopName, phone: s.phone, address_line1: s.addressLine1, address_line2: s.addressLine2,
    district: s.district, state: s.state, pincode: s.pincode, gstin: s.gstin,
  };
}

function titleOf(bill, hasTax, detail) {
  const type = label(S.billTypes, bill.billType, S.billTypeOther);
  const doc = bill.taxDocumentType || detail?.documentType;
  if (!hasTax) return type;
  const taxName = doc === "TAX_INVOICE" ? S.docTaxInvoice : S.docBillOfSupply;
  return `${taxName} - ${type}`;
}

function shopHeader(supplier, shop) {
  const lines = [];
  if (supplier && (supplier.name || supplier.address)) {
    if (supplier.address) lines.push(supplier.address);
    if (shop?.phone) lines.push(`${S.docPhone}: ${shop.phone}`);
    if (supplier.gstin) lines.push(`${S.docGstin}: ${supplier.gstin}`);
    return headerNode(supplier.name || shop?.shop_name || S.appName, lines);
  }
  if (shop) {
    const place = [shop.address_line1, shop.address_line2, shop.district, shop.state, shop.pincode]
      .map((part) => String(part || "").trim()).filter(Boolean).join(", ");
    if (place) lines.push(place);
    if (shop.phone) lines.push(`${S.docPhone}: ${shop.phone}`);
    if (shop.gstin) lines.push(`${S.docGstin}: ${shop.gstin}`);
    return headerNode(shop.shop_name || S.appName, lines);
  }
  return headerNode(S.appName, lines);
}

function headerNode(name, lines) {
  return h("div", { class: "sheet__shop" },
    h("span", { class: "sheet__shop-name", text: name }),
    lines.map((line) => h("span", { text: line })));
}

/** Duplicate on every web copy, plus Cancelled when every line was reversed. */
function marks(bill) {
  return h("div", {},
    h("p", { class: "sheet__mark", text: S.docDuplicate }),
    bill.cancelled ? h("p", { class: "sheet__mark", text: S.docCancelled }) : null);
}

function metaRow(label, value) {
  if (!value) return null;
  return h("div", { class: "sheet__meta-row" },
    h("span", { class: "sheet__meta-label", text: `${label}:` }), h("span", { text: value }));
}

function metaBlock(bill, buyer, detail) {
  const partyName = (buyer?.name || bill.partyName || "").trim() || S.partyUnknown;
  const place = detail?.placeOfSupply || null;
  return h("div", { class: "sheet__meta" },
    metaRow(S.docBillNo, bill.billNumber || S.noValue),
    metaRow(S.docDate, formatDate(bill.createdAt)),
    metaRow(S.docParty, partyName),
    metaRow(S.docGstin, buyer?.gstin || detail?.buyerGstin),
    metaRow(S.docVehicle, bill.vehicleNumber),
    metaRow(S.docCorrects, bill.originalBillNumber),
    metaRow(S.docPlaceOfSupply, place),
    detail?.reverseCharge ? h("div", { class: "sheet__meta-row" }, h("span", { class: "sheet__meta-label", text: S.docReverseCharge })) : null,
  );
}

/**
 * One shown line per lot and rate (the saved bill keeps one line per sale). Lines are joined only when lot, rate, unit,
 * grade, line type and GST rate / HSN match; different lots are never joined. Same rule as the Android app.
 * @param {object[]} lines saved bill lines, in print order
 * @returns {object[]} new objects; the input is not changed
 */
function mergeByLot(lines) {
  const sums = ["bagCount", "weightKg", "grossPaise", "commissionPaise", "rentPaise", "sungamPaise", "amountPaise"];
  const out = new Map();
  lines.forEach((line, index) => {
    const key = line.itemId ? JSON.stringify([line.itemId, line.productId, line.grade, line.rateUnit, line.ratePaise,
      line.lineKind || "NORMAL", line.reasonCode, line.reasonText, line.godownName, line.taxRateBp, line.hsnSac]) : index;
    const soFar = out.get(key);
    if (!soFar) { out.set(key, { ...line }); return; }
    for (const field of sums) {
      if (typeof line[field] !== "number") continue;
      const total = (typeof soFar[field] === "number" ? soFar[field] : 0) + line[field];
      // Money and bags are integers; only the weight can have decimals (kept to grams).
      soFar[field] = field === "weightKg" ? Math.round(total * 1000) / 1000 : total;
    }
  });
  return [...out.values()];
}

/** One printable row per bill line; a crate rent bill has no lines, so it gets its one rent line. */
function lineRows(bill, names) {
  const snapshot = Object.create(null);
  for (const line of bill.taxDetail?.lines || []) {
    const label = String(line?.label || "").trim();
    if (line?.lineId && label) snapshot[line.lineId] = label;
  }
  const out = [];
  if (bill.billType === "CRATE_RENT") {
    const lost = String(bill.reason || "").toLowerCase().includes("lost");
    out.push(plainRow(lost ? S.docLostCrate : S.docCrateRent, bill.totalPaise - (bill.taxAddedPaise || 0),
      bill.taxDetail?.summary?.[0]?.hsnSac));
  }
  for (const line of mergeByLot(bill.lines || [])) {
    const base = snapshot[line.auctionId] || names[line.productId] || S.itemFallback;
    const grade = String(line.grade || "").trim();
    let name = grade ? `${base} (${grade})` : base;
    const godown = String(line.godownName || "").trim();
    if (godown) name = `${name} [${godown.slice(0, 40)}]`;
    if (line.lineKind === "WASTAGE") name = `${name} - ${S.docWastage}`;
    out.push({
      name, hsn: line.hsnSac || "", bags: line.bagCount, weightKg: line.weightKg,
      rate: line.ratePaise > 0 ? `${formatMoney(line.ratePaise)}${label(UNIT_NAMES, line.rateUnit, "") ? ` / ${label(UNIT_NAMES, line.rateUnit, "")}` : ""}` : "",
      grossPaise: line.grossPaise, commissionPaise: line.commissionPaise, rentPaise: line.rentPaise,
      sungamPaise: line.sungamPaise, amountPaise: line.amountPaise,
    });
  }
  if (bill.billType === "OUTSIDE_PURCHASE" && bill.extraChargePaise > 0) {
    out.push(plainRow(S.docSupplierCharges, bill.extraChargePaise, ""));
  }
  return out;
}

function plainRow(name, amountPaise, hsn) {
  return {
    name, hsn: hsn || "", bags: null, weightKg: null, rate: "", grossPaise: amountPaise,
    commissionPaise: 0, rentPaise: 0, sungamPaise: 0, amountPaise,
  };
}

function itemsTable(rows, { farmer, wide, hasTax }) {
  if (rows.length === 0) return null;
  const columns = [{ label: S.docItem, render: (r) => r.name }];
  if (hasTax && wide) columns.push({ label: S.docHsn, render: (r) => r.hsn });
  columns.push({ label: S.docBags, num: true, render: (r) => (Number.isSafeInteger(r.bags) ? formatCount(r.bags) : "") });
  if (wide) columns.push({ label: S.docWeight, num: true, render: (r) => (r.weightKg > 0 ? formatWeight(r.weightKg) : "") });
  columns.push({ label: S.docRate, num: true, render: (r) => r.rate });
  columns.push({ label: farmer ? S.docGross : S.docAmount, num: true, render: (r) => formatMoney(farmer ? r.grossPaise : r.amountPaise) });
  return h("table", {},
    h("thead", {}, h("tr", {}, columns.map((c) => h("th", { scope: "col", class: c.num ? "is-num" : "", text: c.label })))),
    h("tbody", {}, rows.map((row) => h("tr", {}, columns.map((c) => h("td", { class: c.num ? "is-num" : "", text: c.render(row) }))))),
  );
}

function sumRow(label, paise, total = false) {
  return h("div", { class: total ? "sheet__sum-row sheet__sum-row--total" : "sheet__sum-row" },
    h("span", { text: label }), h("span", { text: formatMoney(paise) }));
}

function sumOf(rows, key) {
  return rows.reduce((total, row) => total + (Number.isSafeInteger(row[key]) ? row[key] : 0), 0);
}

function taxHeads(detail) {
  if (!detail) return [];
  return [
    [S.headCgst, detail.cgstPaise], [S.headSgst, detail.sgstPaise], [S.headUtgst, detail.utgstPaise],
    [S.headIgst, detail.igstPaise], [S.headCess, detail.cessPaise],
  ].filter(([, paise]) => Number.isSafeInteger(paise) && paise > 0);
}

function totalsBlock(bill, rows, { farmer, customer, hasTax }) {
  const lines = [];
  if (farmer) {
    lines.push(sumRow(S.docSubtotal, sumOf(rows, "grossPaise")));
    const commission = sumOf(rows, "commissionPaise");
    const rent = sumOf(rows, "rentPaise");
    const sungam = sumOf(rows, "sungamPaise");
    if (commission > 0) lines.push(sumRow(S.docLessCommission, -commission));
    if (rent > 0) lines.push(sumRow(S.docLessRent, -rent));
    if (sungam > 0) lines.push(sumRow(S.docLessSungam, -sungam));
    if (bill.hamaliPaise > 0) lines.push(sumRow(S.docHamali, -bill.hamaliPaise));
  } else {
    lines.push(sumRow(S.docSubtotal, sumOf(rows, "amountPaise")));
    if (customer && bill.hamaliPaise > 0) lines.push(sumRow(S.docHamali, bill.hamaliPaise));
  }
  if (hasTax) {
    for (const [label, paise] of taxHeads(bill.taxDetail)) lines.push(sumRow(label, paise));
    if (bill.taxAddedPaise > 0) lines.push(sumRow(S.docTax, bill.taxAddedPaise));
  }
  lines.push(sumRow(S.docTotal, bill.totalPaise, true));
  if (Number.isSafeInteger(bill.refundPaise) && bill.refundPaise > 0) lines.push(sumRow(S.docRefund, bill.refundPaise));
  return h("div", { class: "sheet__sum" }, lines);
}

function cratesBlock(bill) {
  const crates = Array.isArray(bill.crateInfo) ? bill.crateInfo : [];
  if (crates.length === 0) return null;
  return h("div", { class: "sheet__block" },
    h("h3", { text: S.docCratesTitle }),
    h("table", {},
      h("thead", {}, h("tr", {},
        h("th", { scope: "col", text: S.docItem }),
        h("th", { scope: "col", class: "is-num", text: S.docCrateQty }),
        h("th", { scope: "col", class: "is-num", text: S.docCrateRentDay }))),
      h("tbody", {}, crates.map((c) => h("tr", {},
        h("td", { text: c.crateTypeName }),
        h("td", { class: "is-num", text: formatCount(c.qty) }),
        h("td", { class: "is-num", text: formatMoney(c.firstDayRentPaise) }))))));
}

function taxSummaryBlock(detail, wide) {
  const rows = Array.isArray(detail?.summary) ? detail.summary : [];
  if (rows.length === 0) return null;
  const taxOf = (r) => ["cgstPaise", "sgstPaise", "utgstPaise", "igstPaise", "cessPaise"]
    .reduce((total, key) => total + (Number.isSafeInteger(r[key]) ? r[key] : 0), 0);
  return h("div", { class: "sheet__block" },
    h("h3", { text: S.docTaxSummary }),
    h("table", {},
      h("thead", {}, h("tr", {},
        wide ? h("th", { scope: "col", text: S.docHsn }) : null,
        h("th", { scope: "col", class: "is-num", text: S.docRate }),
        h("th", { scope: "col", class: "is-num", text: S.docTaxable }),
        h("th", { scope: "col", class: "is-num", text: S.gstColTax }))),
      h("tbody", {}, rows.map((r) => h("tr", {},
        wide ? h("td", { text: r.hsnSac || "" }) : null,
        h("td", { class: "is-num", text: formatRateBp(r.rateBp) }),
        h("td", { class: "is-num", text: formatMoney(r.taxablePaise) }),
        h("td", { class: "is-num", text: formatMoney(taxOf(r)) }))))));
}

/** Previous balance, this bill, paid today and balance after: the figures saved on the bill, never recalculated. */
function accountBlock(bill) {
  // previous + this bill (a note lowers the balance) - paid today = balance after, so "this bill" is what is left.
  const thisBill = bill.balanceAfterPaise - bill.previousBalancePaise + bill.paidTodayPaise;
  return h("div", { class: "sheet__block" },
    h("h3", { text: S.docAccountTitle }),
    h("div", { class: "sheet__sum" },
      sumRow(S.docPrevBalance, bill.previousBalancePaise),
      sumRow(S.docThisBill, thisBill),
      sumRow(S.docPaidToday, bill.paidTodayPaise),
      sumRow(S.docBalanceAfter, bill.balanceAfterPaise, true)));
}
