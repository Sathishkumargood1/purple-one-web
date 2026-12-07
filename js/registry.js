// The ONE list of screens. The menu, the dashboard tiles and the router all read this table.
// A new screen = one entry here + its page file. Nothing else needs to know about it.
//
// ready:false  = designed but not built yet; shown as "Coming soon" and not clickable.
// permission   = the server permission that must be in `me.permissions` (the server checks it again).
// businessTypes = null means every business type, otherwise a list of lower-case business type codes.

/** @typedef {{id: string, path: string, titleKey: string, descKey?: string, icon: string, section?: string,
 *   permission?: string, businessTypes?: string[]|null, ready: boolean, isPublic?: boolean,
 *   load?: () => Promise<{mount: Function}>}} Screen */

export const SECTIONS = Object.freeze([
  { id: "sell", titleKey: "sectionSell" },
  { id: "money", titleKey: "sectionMoney" },
  { id: "people", titleKey: "sectionPeople" },
  { id: "reports", titleKey: "sectionReports" },
  { id: "master", titleKey: "sectionMaster" },
]);

/** @type {Screen[]} */
export const SCREENS = Object.freeze([
  { id: "login", path: "/login", titleKey: "loginTitle", icon: "lock", ready: true, isPublic: true,
    load: () => import("./pages/login.js") },
  { id: "dashboard", path: "/dashboard", titleKey: "navDashboard", icon: "home", ready: true,
    load: () => import("./pages/dashboard.js") },

  { id: "bills", path: "/bills", section: "sell", titleKey: "tileBills", descKey: "tileBillsDesc", icon: "receipt",
    permission: "mandi.bill.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/bills.js") },
  // One bill (opened from the list). No section, so it has no menu entry or tile.
  { id: "bill", path: "/bill", titleKey: "billViewTitle", icon: "receipt",
    permission: "mandi.bill.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/bill.js") },
  { id: "cashbook", path: "/cashbook", section: "money", titleKey: "tileCash", descKey: "tileCashDesc", icon: "cash",
    permission: "mandi.cashbook.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/cashbook.js") },
  { id: "ledger", path: "/ledger", section: "people", titleKey: "tileLedger", descKey: "tileLedgerDesc", icon: "people",
    permission: "mandi.bill.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/ledger.js") },
  { id: "pnl", path: "/pnl", section: "reports", titleKey: "tilePnl", descKey: "tilePnlDesc", icon: "chart",
    permission: "mandi.pnl.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/pnl.js") },
  // The server asks for report.data_export on the GST summary, so the tile uses the same permission.
  { id: "gst", path: "/gst", section: "reports", titleKey: "tileGst", descKey: "tileGstDesc", icon: "percent",
    permission: "report.data_export", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/gst.js") },

  // Phase 2 reports (28-Nov-2026). Same permission as the server asks for on each one.
  { id: "daybook", path: "/daybook", section: "money", titleKey: "tileDayBook", descKey: "tileDayBookDesc", icon: "receipt",
    permission: "mandi.pnl.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/daybook.js") },
  { id: "payments", path: "/payments", section: "money", titleKey: "tilePayments", descKey: "tilePaymentsDesc", icon: "cash",
    permission: "mandi.bill.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/payments.js") },
  { id: "ageing", path: "/ageing", section: "people", titleKey: "tileAgeing", descKey: "tileAgeingDesc", icon: "clock",
    permission: "mandi.bill.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/ageing.js") },
  { id: "advances", path: "/advances", section: "people", titleKey: "tileAdvances", descKey: "tileAdvancesDesc", icon: "people",
    permission: "mandi.bill.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/advances.js") },
  { id: "trial", path: "/trial", section: "reports", titleKey: "tileTrial", descKey: "tileTrialDesc", icon: "chart",
    permission: "mandi.pnl.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/trial.js") },
  { id: "balancesheet", path: "/balancesheet", section: "reports", titleKey: "tileBalanceSheet", descKey: "tileBalanceSheetDesc", icon: "chart",
    permission: "mandi.pnl.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/balancesheet.js") },
  { id: "itempnl", path: "/itempnl", section: "reports", titleKey: "tileItemPnl", descKey: "tileItemPnlDesc", icon: "chart",
    permission: "mandi.pnl.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/itempnl.js") },
  { id: "rates", path: "/rates", section: "reports", titleKey: "tileRates", descKey: "tileRatesDesc", icon: "percent",
    permission: "mandi.pnl.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/rates.js") },
  { id: "driver", path: "/driver", section: "reports", titleKey: "tileDriver", descKey: "tileDriverDesc", icon: "receipt",
    permission: "mandi.bill.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/driver.js") },
  // Daily Reports (07-Dec-2026). Same permission as the server asks for on each one.
  { id: "dailysummary", path: "/dailysummary", section: "reports", titleKey: "tileDailySummary", descKey: "tileDailySummaryDesc", icon: "chart",
    permission: "mandi.bill.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/dailysummary.js") },
  { id: "vehiclesettlement", path: "/vehiclesettlement", section: "reports", titleKey: "tileVehicleSettlement", descKey: "tileVehicleSettlementDesc", icon: "arrow",
    permission: "mandi.bill.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/vehiclesettlement.js") },
  { id: "dailysungam", path: "/dailysungam", section: "reports", titleKey: "tileDailySungam", descKey: "tileDailySungamDesc", icon: "percent",
    permission: "mandi.charges.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/dailysungam.js") },
  { id: "ratecard", path: "/ratecard", section: "reports", titleKey: "tileRateCard", descKey: "tileRateCardDesc", icon: "percent",
    permission: "mandi.bill.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/ratecard.js") },
  { id: "cashflow", path: "/cashflow", section: "money", titleKey: "tileCashflow", descKey: "tileCashflowDesc", icon: "cash",
    permission: "mandi.cashbook.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/cashflow.js") },
  { id: "stock", path: "/stock", section: "reports", titleKey: "tileStock", descKey: "tileStockDesc", icon: "inbox",
    permission: "mandi.auction.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/stock.js") },

  // Phase 3 master data, view only (lists; the detail records stay in the app).
  { id: "parties", path: "/parties", section: "master", titleKey: "tileParties", descKey: "tilePartiesDesc", icon: "people",
    permission: "customer.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/parties.js") },
  { id: "products", path: "/products", section: "master", titleKey: "tileProducts", descKey: "tileProductsDesc", icon: "inbox",
    permission: "product.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/products.js") },
  { id: "vehicles", path: "/vehicles", section: "master", titleKey: "tileVehicles", descKey: "tileVehiclesDesc", icon: "arrow",
    permission: "vehicle.view", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/vehicles.js") },
  { id: "crates", path: "/crates", section: "master", titleKey: "tileCrates", descKey: "tileCratesDesc", icon: "inbox",
    permission: "mandi.crate_manage", businessTypes: ["mandi"], ready: true,
    load: () => import("./pages/crates.js") },
]);

/** @param {string} path @returns {Screen|undefined} */
export function findScreen(path) {
  return SCREENS.find((screen) => screen.path === path);
}

/**
 * Screens that appear as tiles / menu entries for this person: right permission, right business type.
 * @param {{permissions: string[], businessType: string}} me
 * @returns {Screen[]}
 */
export function visibleScreens(me) {
  return SCREENS.filter((screen) => {
    if (!screen.section) return false;
    if (screen.permission && !me.permissions.includes(screen.permission)) return false;
    if (screen.businessTypes && !screen.businessTypes.includes(me.businessType)) return false;
    return true;
  });
}
