// Keeps a signed-in page alive while it is really being used, and signs out when it is not.
// - Real use (mouse, keys, touch, scroll) extends the session with a small "ping" call.
// - After 13 quiet minutes a dialog asks "Are you still there?"; at 15 minutes the person is signed out.
// - The server enforces the same limits and an 8 hour hard limit; this only removes data from an
//   unattended screen sooner.
import * as api from "./api.js";
import { showDialog } from "./dialog.js";
import { S } from "./strings.js";

const IDLE_LIMIT_MS = 15 * 60 * 1000;
const IDLE_WARN_MS = 13 * 60 * 1000;
const PING_EVERY_MS = 4 * 60 * 1000;
const TICK_MS = 15 * 1000;
const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart"];

let tickTimer = null;
let lastActivity = 0;
let lastPing = 0;
let activitySincePing = false;
let warning = null;
let onExpire = null;

function markActivity() {
  lastActivity = Date.now();
  activitySincePing = true;
}

/**
 * Start watching. Call once after a successful sign-in.
 * @param {() => void} expireHandler called once when the idle limit is reached
 */
export function start(expireHandler) {
  stop();
  onExpire = expireHandler;
  lastActivity = Date.now();
  lastPing = Date.now();
  activitySincePing = false;
  for (const name of ACTIVITY_EVENTS) {
    window.addEventListener(name, markActivity, { passive: true });
  }
  tickTimer = window.setInterval(tick, TICK_MS);
}

/** Stop watching and remove every listener and timer. */
export function stop() {
  for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, markActivity);
  if (tickTimer !== null) window.clearInterval(tickTimer);
  tickTimer = null;
  if (warning) warning.close("stopped");
  warning = null;
  onExpire = null;
}

async function tick() {
  const now = Date.now();
  const idle = now - lastActivity;

  if (idle >= IDLE_LIMIT_MS) {
    const handler = onExpire;
    stop();
    if (handler) handler();
    return;
  }

  if (idle >= IDLE_WARN_MS) {
    askIfStillThere();
    return;
  }

  if (activitySincePing && now - lastPing >= PING_EVERY_MS) {
    await ping();
  }
}

async function ping() {
  lastPing = Date.now();
  activitySincePing = false;
  try {
    await api.post("/api/v2/web/ping", {});
  } catch {
    // A network problem is retried on the next tick. A 401 is handled by the session-ended handler in api.js.
  }
}

function askIfStillThere() {
  if (warning) return;
  warning = showDialog({
    title: S.idleWarnTitle,
    message: S.idleWarn,
    actions: [{ label: S.idleStay, value: "stay", primary: true }],
  });
  const current = warning;
  current.result.then(async (value) => {
    if (warning === current) warning = null;
    if (value === "stay") {
      markActivity();
      await ping();
    }
  });
}
