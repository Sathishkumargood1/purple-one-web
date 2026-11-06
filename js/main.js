// Boot: check settings, find out if someone is signed in, then run the router.
// Each screen is a module with mount(container, ctx) that returns a destroy function.
import { env } from "./core/env.js";
import { S } from "./core/strings.js";
import * as auth from "./core/auth.js";
import * as router from "./core/router.js";
import * as session from "./core/session.js";
import { ApiError, setSessionEndedHandler } from "./core/api.js";
import { alertDialog, messageForError } from "./core/dialog.js";
import { findScreen } from "./registry.js";
import { buildShell } from "./components/shell.js";
import { clear } from "./core/dom.js";

const root = document.getElementById("app");

/** @type {null | (() => void)} */
let destroyPage = null;
/** @type {null | AbortController} */
let pageAbort = null;
/** @type {null | ReturnType<typeof buildShell>} */
let shell = null;
let navigationId = 0;
let endingSession = false;

setSessionEndedHandler(() => {
  if (auth.getMe()) endSession(S.sessionEnded, S.sessionEndedTitle);
});

if (!env.ok) {
  alertDialog(S.errorConfig);
} else {
  router.start(onRoute);
}

/** @param {import("./core/router.js").Route} route */
async function onRoute(route) {
  const thisNavigation = ++navigationId;
  teardownPage();

  const screen = findScreen(route.path);
  const controller = new AbortController();
  pageAbort = controller;

  if (!auth.getMe()) {
    try {
      await auth.loadMe(controller.signal);
      session.start(() => endSession(S.idleOut, S.sessionEndedTitle));
    } catch (error) {
      if (error instanceof ApiError && error.kind === "aborted") return;
      if (!(error instanceof ApiError && error.kind === "auth")) {
        await alertDialog(messageForError(error));
      }
    }
    if (thisNavigation !== navigationId) return;
  }

  const me = auth.getMe();
  if (screen?.isPublic) {
    if (me) { router.navigate("/dashboard"); return; }
    dropShell();
    await showPage(() => import("./pages/login.js"), root, { signal: controller.signal, onSignedIn }, thisNavigation);
    return;
  }

  if (!me) { router.navigate("/login"); return; }

  if (!shell) {
    shell = buildShell(me, { onLogout: () => endSession(null) });
    clear(root);
    root.append(shell.element);
  }
  const target = screen && screen.ready && screen.load ? screen : null;
  if (target) shell.setActive(target);
  else shell.setActive({ id: "none", titleKey: "notFoundTitle" });

  const loader = target ? target.load : () => import("./pages/notfound.js");
  await showPage(loader, shell.view, { me, query: route.query, signal: controller.signal }, thisNavigation);
  shell.view.focus({ preventScroll: true });
}

async function showPage(loader, container, ctx, thisNavigation) {
  try {
    const module = await loader();
    if (thisNavigation !== navigationId || ctx.signal.aborted) return;
    destroyPage = module.mount(container, ctx);
  } catch (error) {
    if (thisNavigation !== navigationId) return;
    await alertDialog(S.errorServer);
  }
}

function onSignedIn() {
  session.start(() => endSession(S.idleOut, S.sessionEndedTitle));
  router.navigate("/dashboard");
}

function teardownPage() {
  if (pageAbort) pageAbort.abort();
  pageAbort = null;
  if (destroyPage) destroyPage();
  destroyPage = null;
}

function dropShell() {
  if (shell) shell.destroy();
  shell = null;
  clear(root);
}

/**
 * Sign out: stop the watchers, tell the server, wipe the screen, then go to the login page.
 * @param {string|null} message shown in a dialog first (null = the person pressed Log out)
 * @param {string} [title]
 */
async function endSession(message, title) {
  if (endingSession) return;
  endingSession = true;
  session.stop();
  teardownPage();
  dropShell();
  try {
    await auth.logout();
  } catch {
    auth.clearLocal();
  }
  if (message) await alertDialog(message, { title, tone: "info" });
  endingSession = false;
  router.navigate("/login");
}
