// The Purple One logo, one place. Every screen that shows the logo uses this (same file, same size classes).
import { h } from "../core/dom.js";

const LOGO_PATH = "img/logo.png";

/** Decorative aurora layer for a .brand-surface (purple light drifting slowly; see brand.css). */
export function auroraLayer() {
  return h("div", { class: "aurora", "aria-hidden": "true" },
    h("span", { class: "aurora__blob aurora__blob--1" }),
    h("span", { class: "aurora__blob aurora__blob--2" }),
    h("span", { class: "aurora__blob aurora__blob--3" }),
    h("span", { class: "aurora__blob aurora__blob--4" }),
  );
}

/**
 * @param {"sm"|"md"|"lg"} [size]
 * @returns {HTMLImageElement}
 */
export function brandLogo(size = "md") {
  const classes = size === "md" ? "brand-logo" : `brand-logo brand-logo--${size}`;
  // Decorative: the product name is always written next to the logo, so the image has an empty alt text.
  return h("img", { class: classes, src: LOGO_PATH, alt: "", width: 40, height: 40, decoding: "async" });
}
