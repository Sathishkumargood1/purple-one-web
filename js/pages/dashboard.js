// Dashboard: plain greeting, four summary cards, report tiles grouped by section, and the latest bills.
import { h, clear } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { ApiError } from "../core/api.js";
import { showDialog } from "../core/dialog.js";
import { formatDate, formatMoney } from "../core/format.js";
import { SECTIONS, findScreen, visibleScreens } from "../registry.js";
import { statCard } from "../components/statcard.js";
import { dataTable } from "../components/datatable.js";

const RECENT_BILLS = 5;

/**
 * @param {HTMLElement} container
 * @param {{me: import("../core/auth.js").Me, signal: AbortSignal}} ctx
 * @returns {() => void} destroy
 */
export function mount(container, ctx) {
  const { me, signal } = ctx;

  const cards = {
    sales: statCard({ label: S.statSales, hint: S.statSalesHint, iconName: "receipt" }),
    receive: statCard({ tone: "positive", label: S.statReceive, hint: S.statReceiveHint, iconName: "people" }),
    pay: statCard({ tone: "negative", label: S.statPay, hint: S.statPayHint, iconName: "arrow" }),
    cash: statCard({ label: S.statCash, hint: S.statCashHint, iconName: "cash" }),
  };
  const recentBody = h("div", { class: "card__body" }, skeletonRows());

  const page = h("div", { class: "page" },
    greeting(),
    h("div", { class: "stats" }, Object.values(cards).map((card) => card.element)),
    tileGroups(),
    h("section", { class: "card", "aria-labelledby": "recent-title" },
      h("div", { class: "card__head" },
        h("h2", { id: "recent-title", text: S.recentTitle }),
        seeAllLink(),
      ),
      recentBody,
    ),
  );
  clear(container);
  container.append(page);
  load();
  return () => clear(container);

  function greeting() {
    const hour = new Date().getHours();
    const word = hour < 12 ? S.greetMorning : hour < 17 ? S.greetAfternoon : S.greetEvening;
    return h("div", { class: "greeting" },
      h("h1", { text: `${word}, ${me.userName}` }),
      h("p", { text: S.dashSubtitle(formatDate(new Date())) }),
    );
  }

  function tileGroups() {
    const visible = visibleScreens(me);
    const wrap = h("section", { "aria-labelledby": "reports-title" },
      h("h2", { class: "section-title", id: "reports-title", text: S.reportsTitle }));
    const groups = h("div", { class: "tile-groups" });
    for (const section of SECTIONS) {
      const items = visible.filter((screen) => screen.section === section.id);
      if (items.length === 0) continue;
      groups.append(h("div", {},
        h("h3", { class: "section-title", text: S[section.titleKey] }),
        h("div", { class: "tiles" }, items.map(tile)),
      ));
    }
    wrap.append(groups);
    return wrap;
  }

  function tile(screen) {
    const body = [
      h("span", { class: "tile__icon" }, icon(screen.icon, 22)),
      h("span", { class: "tile__text" },
        h("span", { class: "tile__title", text: S[screen.titleKey] }),
        h("span", { class: "tile__desc", text: S[screen.descKey] }),
      ),
    ];
    if (screen.ready) {
      return h("a", { class: "tile", href: `#${screen.path}` }, ...body, icon("arrow", 18));
    }
    body[1].append(h("span", { class: "chip chip--neutral", text: S.comingSoon }));
    return h("div", { class: "tile", "aria-disabled": "true" }, ...body);
  }

  function seeAllLink() {
    const bills = findScreen("/bills");
    if (!bills?.ready) return null;
    return h("a", { class: "btn btn--ghost", href: "#/bills" }, h("span", { text: S.recentSeeAll }), icon("arrow", 16));
  }

  function skeletonRows() {
    return h("div", { class: "state", "aria-hidden": "true" },
      [1, 2, 3].map(() => h("span", { class: "skeleton skeleton--row" })));
  }

  async function load() {
    const [summary, bills] = await Promise.allSettled([
      api.get("/api/v2/web/summary", { signal }),
      api.get("/api/v2/enterprise/mandi/bills", { signal, query: { limit: RECENT_BILLS } }),
    ]);
    if (signal.aborted) return;

    const summaryData = summary.status === "fulfilled" ? summary.value.data : null;
    cards.sales.setPaise(summaryData?.salesTodayPaise ?? null);
    cards.receive.setPaise(summaryData?.toReceivePaise ?? null);
    cards.pay.setPaise(summaryData?.toPayPaise ?? null);
    cards.cash.setPaise(summaryData?.cashInHandPaise ?? null);

    clear(recentBody);
    if (bills.status === "fulfilled") {
      recentBody.className = "";
      recentBody.append(billsTable(Array.isArray(bills.value.data) ? bills.value.data : []));
    } else {
      recentBody.className = "";
      recentBody.append(billsTable([]));
    }

    const failures = [summary, bills].filter((result) => result.status === "rejected");
    const endedSession = failures.some((result) => result.reason instanceof ApiError && result.reason.kind === "auth");
    if (failures.length > 0 && !endedSession) {
      const choice = await showDialog({
        title: S.errorTitle,
        message: S.errorPartial,
        tone: "error",
        actions: [
          { label: S.dialogCancel, value: "cancel" },
          { label: S.dialogTryAgain, value: "retry", primary: true },
        ],
      }).result;
      if (choice === "retry" && !signal.aborted) {
        load();
      }
    }
  }
}

/** @param {any[]} rows */
function billsTable(rows) {
  return dataTable({
    caption: S.recentTitle,
    emptyTitle: S.recentEmpty,
    emptyHint: S.recentEmptyHint,
    rows,
    columns: [
      { key: "billNumber", label: S.colBillNo, strong: true, render: (bill) => bill.billNumber || S.noValue },
      { key: "partyName", label: S.colParty, render: (bill) => bill.partyName || S.partyUnknown },
      { key: "billType", label: S.colType, render: (bill) => S.billTypes[bill.billType] || S.billTypeOther },
      { key: "totalPaise", label: S.colAmount, numeric: true, strong: true, render: (bill) => formatMoney(bill.totalPaise) },
      { key: "createdAt", label: S.colDate, render: (bill) => formatDate(bill.createdAt) },
      { key: "status", label: S.colStatus, render: statusChip },
    ],
  });
}

function statusChip(bill) {
  if (bill.cancelled) return h("span", { class: "chip chip--bad", text: S.statusCancelled });
  if (bill.paymentIntent === "PAID") return h("span", { class: "chip chip--ok", text: S.statusPaid });
  if (bill.paymentIntent === "PENDING") return h("span", { class: "chip chip--warn", text: S.statusPending });
  return h("span", { class: "chip chip--neutral", text: S.statusCredit });
}
