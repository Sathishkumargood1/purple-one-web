// The ONLY place that talks to the server. No other file may call fetch.
// - Cookies carry the session (HttpOnly, set by the server). JavaScript never sees a token.
// - Every call sends X-PO-Web: 1 (CSRF guard) and has a timeout.
// - The viewer is read-only: GET is allowed for any API path, POST only for the sign-in/session paths below.
import { env } from "./env.js";

const TIMEOUT_MS = 20000;
const API_PREFIX = "/api/v2/";

/** The only POST paths the viewer may call. Nothing here changes business data. */
const SESSION_POST_PATHS = new Set([
  "/api/v2/web/login",
  "/api/v2/web/verify-pin",
  "/api/v2/web/ping",
  "/api/v2/web/logout",
]);

/**
 * kind: "auth" | "forbidden" | "owner_only" | "blocked" | "plan" | "locked" | "rate" |
 *       "pin_not_set" | "must_reset" | "invalid" | "server" | "network" | "config" | "aborted"
 */
export class ApiError extends Error {
  /** @param {string} kind */
  constructor(kind) {
    super(kind);
    this.name = "ApiError";
    this.kind = kind;
  }
}

/** @type {null | (() => void)} */
let sessionEndedHandler = null;

/** Called when a signed-in session gets 401 (ended on the server). */
export function setSessionEndedHandler(handler) {
  sessionEndedHandler = handler;
}

/**
 * @param {string} path e.g. "/api/v2/enterprise/mandi/bills"
 * @param {{query?: Record<string, string|number|undefined>, signal?: AbortSignal, publicCall?: boolean}} [options]
 * @returns {Promise<{data: any, nextCursor: string|null}>}
 */
export function get(path, options = {}) {
  return send("GET", path, options);
}

/**
 * @param {string} path one of SESSION_POST_PATHS
 * @param {any} [body]
 * @param {{signal?: AbortSignal, publicCall?: boolean}} [options]
 */
export function post(path, body, options = {}) {
  if (!SESSION_POST_PATHS.has(path)) throw new ApiError("config");
  return send("POST", path, { ...options, body });
}

async function send(method, path, { query, signal, publicCall = false, body } = {}) {
  if (!env.ok || !path.startsWith(API_PREFIX)) throw new ApiError("config");

  const url = new URL(path, env.apiBase);
  // "../" in a path is resolved by URL(): check again AFTER that, so no value can walk out of /api/v2/.
  if (!url.pathname.startsWith(API_PREFIX) || url.origin !== new URL(env.apiBase).origin) throw new ApiError("config");
  for (const [name, value] of Object.entries(query || {})) {
    if (value !== undefined && value !== "") url.searchParams.set(name, String(value));
  }

  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const headers = { Accept: "application/json", "X-PO-Web": "1" };
  const init = { method, headers, credentials: "include", cache: "no-store", signal: combined };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    if (signal?.aborted) throw new ApiError("aborted");
    throw new ApiError("network");
  }

  if (response.ok) {
    const nextCursor = response.headers.get("X-Next-Cursor");
    if (response.status === 204) {
      await response.arrayBuffer();   // read the empty body so the connection is closed cleanly
      return { data: null, nextCursor };
    }
    try {
      return { data: await response.json(), nextCursor };
    } catch {
      throw new ApiError("server");
    }
  }
  throw await toError(response, publicCall);
}

async function toError(response, publicCall) {
  let code = "";
  try {
    const payload = await response.json();
    const detail = payload?.detail;
    code = typeof detail === "object" && detail !== null ? String(detail.code || "") : "";
  } catch {
    code = "";
  }

  switch (response.status) {
    case 401:
      if (!publicCall && sessionEndedHandler) sessionEndedHandler();
      return new ApiError("auth");
    case 402:
      return new ApiError("plan");
    case 403:
      if (code === "ACCOUNT_BLOCKED") return new ApiError("blocked");
      if (code === "OWNER_ONLY") return new ApiError("owner_only");
      if (code === "ACCOUNT_LOCKED") return new ApiError("locked");
      if (code === "PIN_NOT_SET") return new ApiError("pin_not_set");
      if (code === "MUST_RESET") return new ApiError("must_reset");
      return new ApiError("forbidden");
    case 422:
      return new ApiError("invalid");
    case 429:
      return new ApiError("rate");
    default:
      return new ApiError("server");
  }
}
