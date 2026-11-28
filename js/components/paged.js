// The one paged list. Every list that can grow uses it: first page, then "Load more" with the server's cursor
// (X-Next-Cursor). A table is built by datatable.js, so all lists look and behave the same.
import { h, clear } from "../core/dom.js";
import { S } from "../core/strings.js";
import { ApiError } from "../core/api.js";
import { askRetry } from "../core/dialog.js";
import { dataTable } from "./datatable.js";

/** A page can never keep more rows than this in memory; after that the person narrows the filters. */
const MAX_ROWS = 5000;

/**
 * @param {{columns: import("./datatable.js").Column[], caption: string, emptyTitle: string, emptyHint: string,
 *   signal: AbortSignal, fetchPage: (cursor: string|null) => Promise<{data: any, nextCursor: string|null}>}} options
 * @returns {{element: HTMLElement, reload: () => Promise<void>, rows: () => any[]}}
 */
export function pagedTable({ columns, caption, emptyTitle, emptyHint, signal, fetchPage }) {
  const tableHost = h("div", {});
  const moreButton = h("button", {
    type: "button", class: "btn btn--secondary", text: S.loadMore, on: { click: () => loadNext() },
  });
  const footer = h("div", { class: "paged__more" }, moreButton);
  footer.hidden = true;
  const element = h("div", { class: "paged" }, tableHost, footer);

  let rows = [];
  let cursor = null;
  let busy = false;
  let generation = 0;

  function render() {
    clear(tableHost);
    tableHost.append(dataTable({ columns, rows, caption, emptyTitle, emptyHint }));
    footer.hidden = !(cursor && rows.length < MAX_ROWS);
  }

  function showLoading() {
    clear(tableHost);
    tableHost.append(h("div", { class: "state", "aria-hidden": "true" },
      [1, 2, 3].map(() => h("span", { class: "skeleton skeleton--row" }))));
  }

  async function loadNext() {
    if (busy || signal.aborted) return;
    busy = true;
    const mine = generation;
    moreButton.classList.add("is-busy");
    moreButton.disabled = true;
    try {
      for (;;) {
        try {
          const { data, nextCursor } = await fetchPage(cursor);
          if (mine !== generation || signal.aborted) return;
          rows = rows.concat(Array.isArray(data) ? data : []);
          cursor = nextCursor;
          break;
        } catch (error) {
          if (mine !== generation || signal.aborted) return;
          if (error instanceof ApiError && (error.kind === "aborted" || error.kind === "auth")) return;
          if (!(await askRetry(error)) || mine !== generation || signal.aborted) break;
        }
      }
      render();
    } finally {
      if (mine === generation) {   // an old call must not clear the flags of the newer one
        busy = false;
        moreButton.classList.remove("is-busy");
        moreButton.disabled = false;
      }
    }
  }

  async function reload() {
    generation += 1;          // any answer still on its way for the old filters is ignored
    busy = false;
    rows = [];
    cursor = null;
    footer.hidden = true;
    showLoading();
    await loadNext();
  }

  return { element, reload, rows: () => rows };
}
