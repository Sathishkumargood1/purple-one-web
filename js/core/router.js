// Hash router: "#/bills?type=CUSTOMER_SALE&from=2026-11-01".
// Works the same with `python -m http.server` and with Cloudflare Pages, and the hash never reaches
// any server log. Only filters go here, never names, amounts, search text or tokens.

/** @typedef {{path: string, query: URLSearchParams}} Route */

/** @returns {Route} */
export function currentRoute() {
  const raw = window.location.hash.replace(/^#/, "") || "/dashboard";
  const [pathPart, queryPart = ""] = raw.split("?");
  const path = pathPart.startsWith("/") ? pathPart : `/${pathPart}`;
  return { path, query: new URLSearchParams(queryPart) };
}

/**
 * Go to a screen. Empty values are left out of the link.
 * @param {string} path
 * @param {Record<string, string|undefined>} [query]
 */
export function navigate(path, query = {}) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value) params.set(name, value);
  }
  const text = params.toString();
  const target = `#${path}${text ? `?${text}` : ""}`;
  if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    window.location.hash = target;
  }
}

/**
 * Call `onRoute` now and on every hash change.
 * @param {(route: Route) => void} onRoute
 * @returns {() => void} stop function that removes the listener
 */
export function start(onRoute) {
  const handler = () => onRoute(currentRoute());
  window.addEventListener("hashchange", handler);
  handler();
  return () => window.removeEventListener("hashchange", handler);
}
