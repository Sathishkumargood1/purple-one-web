// One bill: the stored bill shown as the printable sheet, with a paper size choice and a Print button.
// View only: nothing here changes the bill. Every copy printed here is marked Duplicate.
import { h, clear } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { S } from "../core/strings.js";
import * as api from "../core/api.js";
import { loadOrAsk } from "../core/load.js";
import { selectField } from "../components/field.js";
import { buildBillSheet, PAPERS } from "../components/billsheet.js";
import { isBillId } from "../components/billcells.js";
import { printButton } from "../components/printbar.js";

const NAMES_PER_CALL = 50;
const PAPER_LABELS = { a4: "paperA4", w80: "paper80", w58: "paper58" };

/**
 * @param {HTMLElement} container
 * @param {{signal: AbortSignal, query: URLSearchParams}} ctx
 * @returns {() => void} destroy
 */
export function mount(container, ctx) {
  const { signal, query } = ctx;
  const id = query.get("id");
  const sheetHost = h("div", { class: "bill-sheet-host" },
    h("div", { class: "state", "aria-hidden": "true" }, [1, 2, 3].map(() => h("span", { class: "skeleton skeleton--row" }))));
  const paper = selectField({
    id: "bill-paper", label: S.billPaper,
    options: PAPERS.map((code) => ({ value: code, label: S[PAPER_LABELS[code]] })),
    value: PAPERS.includes(query.get("paper")) ? query.get("paper") : "a4",
  });
  const print = printButton();
  print.disabled = true;

  clear(container);
  container.append(h("div", { class: "page" },
    h("div", { class: "page-head no-print" },
      h("a", { class: "btn btn--secondary", href: "#/bills" }, icon("arrow", 16), h("span", { text: S.back })),
      h("div", { class: "toolbar" }, paper.element, print)),
    h("p", { class: "note-line no-print", text: S.printNote }),
    sheetHost,
  ));

  let data = null;   // {bill, shop, names} once loaded
  paper.input.addEventListener("change", render);
  if (isBillId(id)) load(); else showNotFound();
  return () => clear(container);

  function showNotFound() {
    clear(sheetHost);
    sheetHost.append(h("div", { class: "card state" },
      h("span", { class: "state__icon" }, icon("alert", 40)),
      h("h2", { text: S.billNotFound }),
      h("a", { class: "btn btn--primary", href: "#/bills", text: S.back })));
  }

  function render() {
    if (!data) return;
    clear(sheetHost);
    sheetHost.append(buildBillSheet({ ...data, paper: paper.input.value }));
  }

  async function load() {
    const loaded = await loadOrAsk(async () => {
      const [billResult, shopResult] = await Promise.allSettled([
        api.get(`/api/v2/enterprise/mandi/bills/${id}`, { signal }),
        api.get("/api/v2/enterprise/business-profile", { signal }),
      ]);
      if (billResult.status === "rejected") throw billResult.reason;
      const bill = billResult.value.data;
      const shop = shopResult.status === "fulfilled" ? shopResult.value.data : null;   // the sheet still prints without it
      return { bill, shop, names: await productNames(bill) };
    }, signal);
    if (!loaded || signal.aborted) {
      if (!signal.aborted) showNotFound();
      return;
    }
    data = loaded;
    print.disabled = false;
    render();
  }

  /** Names for lines whose product name was not frozen on the bill (old bills only). */
  async function productNames(bill) {
    const labelled = new Set((bill.taxDetail?.lines || []).filter((l) => l?.label).map((l) => l.lineId));
    const wanted = [...new Set((bill.lines || [])
      .filter((line) => line.productId && !labelled.has(line.auctionId))
      .map((line) => line.productId))];
    const names = Object.create(null);   // no inherited keys, whatever the server sends
    for (let start = 0; start < wanted.length; start += NAMES_PER_CALL) {
      try {
        const { data: answer } = await api.get("/api/v2/web/product-names", {
          signal, query: { ids: wanted.slice(start, start + NAMES_PER_CALL).join(",") },
        });
        for (const [key, value] of Object.entries(answer?.names || {})) {
          if (typeof value === "string" && value) names[key] = value;
        }
      } catch {
        break;   // an unknown name prints as "Item"; the bill itself is still right
      }
    }
    return names;
  }
}
