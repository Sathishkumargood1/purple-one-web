// App shell for signed-in screens: sidebar (drawer on a phone), top bar, and the content area.
import { h } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { brandLogo } from "./brand.js";
import { S } from "../core/strings.js";
import { SECTIONS, visibleScreens } from "../registry.js";

/**
 * @param {import("../core/auth.js").Me} me
 * @param {{onLogout: () => void}} options
 * @returns {{element: HTMLElement, view: HTMLElement, setActive: (screen: import("../registry.js").Screen) => void, destroy: () => void}}
 */
export function buildShell(me, { onLogout }) {
  const titleEl = h("h1", { class: "topbar__title", id: "page-title" });
  const viewOnlyChip = h("span", { class: "chip chip--neutral topbar__viewonly" }, icon("eye", 14), h("span", { text: S.viewOnly }));
  const view = h("main", { class: "main", id: "main", tabindex: "-1" });
  const navLinks = new Map();

  const menuButton = h("button", {
    type: "button", class: "btn btn--ghost btn--icon topbar__menu",
    "aria-label": S.navMenu, "aria-expanded": "false", "aria-controls": "sidebar",
    on: { click: () => setNavOpen(true) },
  }, icon("menu", 22));

  const closeButton = h("button", {
    type: "button", class: "btn btn--ghost btn--icon topbar__menu",
    "aria-label": S.navClose, on: { click: () => setNavOpen(false) },
  }, icon("close", 22));

  const nav = h("nav", { class: "sidebar__nav", "aria-label": S.navMain });
  nav.append(buildLink({ id: "dashboard", path: "/dashboard", titleKey: "navDashboard", icon: "home", ready: true }));
  const visible = visibleScreens(me);
  for (const section of SECTIONS) {
    const items = visible.filter((screen) => screen.section === section.id);
    if (items.length === 0) continue;
    nav.append(h("p", { class: "nav-section", text: S[section.titleKey] }));
    for (const screen of items) nav.append(buildLink(screen));
  }

  const sidebar = h("aside", { class: "sidebar", id: "sidebar" },
    h("div", { class: "sidebar__brand" },
      brandLogo("sm"),
      h("span", { text: S.appName }),
      h("span", { class: "sidebar__close" }, closeButton),
    ),
    nav,
  );

  const topbar = h("header", { class: "topbar" },
    menuButton,
    h("div", { class: "topbar__heading" }, titleEl, viewOnlyChip),
    h("div", { class: "topbar__business" }, icon("shield", 16), h("span", { text: me.businessName })),
    h("div", { class: "topbar__user", title: S.accountOf(me.userName) },
      h("span", { class: "avatar", "aria-hidden": "true", text: initialOf(me.userName) }),
      h("span", { class: "topbar__user-name", text: me.userName }),
    ),
    h("button", { type: "button", class: "btn btn--secondary", "aria-label": S.logout, on: { click: onLogout } },
      icon("logout", 18), h("span", { class: "topbar__logout-text", text: S.logout })),
  );

  const element = h("div", { class: "shell" },
    h("a", { class: "skip-link", href: "#main", text: S.skipToContent, on: { click: focusMain } }),
    sidebar,
    h("div", { class: "nav-backdrop", on: { click: () => setNavOpen(false) } }),
    topbar,
    view,
  );

  function onKeydown(event) {
    if (event.key === "Escape" && element.classList.contains("is-nav-open")) setNavOpen(false);
  }
  document.addEventListener("keydown", onKeydown);

  function setNavOpen(open) {
    element.classList.toggle("is-nav-open", open);
    menuButton.setAttribute("aria-expanded", String(open));
    if (!open) menuButton.focus();
  }

  function focusMain(event) {
    event.preventDefault();
    view.focus();
  }

  function buildLink(screen) {
    const content = [icon(screen.icon, 20), h("span", { class: "nav-link__label", text: S[screen.titleKey] })];
    let link;
    if (screen.ready) {
      link = h("a", { class: "nav-link", href: `#${screen.path}`, on: { click: () => setNavOpen(false) } }, ...content);
    } else {
      link = h("span", { class: "nav-link", "aria-disabled": "true" }, ...content,
        h("span", { class: "nav-badge", text: S.soon }));
    }
    navLinks.set(screen.id, link);
    return link;
  }

  function setActive(screen) {
    for (const [id, link] of navLinks) {
      if (id === screen.id) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    titleEl.textContent = S[screen.titleKey];
    document.title = `${S[screen.titleKey]} - ${S.appName}`;
    setNavOpen(false);
  }

  return {
    element,
    view,
    setActive,
    destroy: () => document.removeEventListener("keydown", onKeydown),
  };
}

function initialOf(name) {
  const first = String(name || "").trim().charAt(0);
  return first ? first.toUpperCase() : "?";
}
