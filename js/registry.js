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
]);

/** @type {Screen[]} */
export const SCREENS = Object.freeze([
  { id: "login", path: "/login", titleKey: "loginTitle", icon: "lock", ready: true, isPublic: true,
    load: () => import("./pages/login.js") },
  { id: "dashboard", path: "/dashboard", titleKey: "navDashboard", icon: "home", ready: true,
    load: () => import("./pages/dashboard.js") },

  { id: "bills", path: "/bills", section: "sell", titleKey: "tileBills", descKey: "tileBillsDesc", icon: "receipt",
    permission: "mandi.bill.view", businessTypes: ["mandi"], ready: false },
  { id: "cashbook", path: "/cashbook", section: "money", titleKey: "tileCash", descKey: "tileCashDesc", icon: "cash",
    permission: "mandi.cashbook.view", businessTypes: ["mandi"], ready: false },
  { id: "ledger", path: "/ledger", section: "people", titleKey: "tileLedger", descKey: "tileLedgerDesc", icon: "people",
    permission: "mandi.bill.view", businessTypes: ["mandi"], ready: false },
  { id: "pnl", path: "/pnl", section: "reports", titleKey: "tilePnl", descKey: "tilePnlDesc", icon: "chart",
    permission: "mandi.pnl.view", businessTypes: ["mandi"], ready: false },
  { id: "gst", path: "/gst", section: "reports", titleKey: "tileGst", descKey: "tileGstDesc", icon: "percent",
    permission: "mandi.bill.view", businessTypes: ["mandi"], ready: false },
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
