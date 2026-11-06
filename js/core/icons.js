// Inline SVG icons (24x24, stroke). Built with createElementNS, so no markup strings.
import { svg } from "./dom.js";

const PATHS = {
  home: ["M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"],
  receipt: ["M6 3h12v18l-3-2-3 2-3-2-3 2z", "M9 8h6", "M9 12h6"],
  chart: ["M4 20V10", "M10 20V4", "M16 20v-8", "M22 20H2"],
  percent: ["M19 5L5 19", "M7.5 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z", "M16.5 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"],
  cash: ["M3 7h18v12H3z", "M3 7l2-3h14l2 3", "M16 13h2"],
  people: ["M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M2 20c0-3 3-5 6-5s6 2 6 5", "M15 15c3 0 7 1 7 5"],
  logout: ["M9 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4", "M16 17l5-5-5-5", "M21 12H9"],
  menu: ["M4 6h16", "M4 12h16", "M4 18h16"],
  close: ["M6 6l12 12", "M18 6L6 18"],
  eye: ["M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"],
  eyeOff: ["M3 3l18 18", "M10.6 6.1A9.8 9.8 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9", "M6.5 6.5A17 17 0 0 0 2 12s4 7 10 7a9.7 9.7 0 0 0 4-.9"],
  lock: ["M5 11h14v10H5z", "M8 11V7a4 4 0 0 1 8 0v4"],
  shield: ["M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", "M9 12l2 2 4-4"],
  alert: ["M12 3l10 18H2z", "M12 10v5", "M12 18h.01"],
  arrow: ["M5 12h14", "M13 6l6 6-6 6"],
  clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7v5l3 2"],
  inbox: ["M3 13l3-8h12l3 8", "M3 13v6h18v-6", "M3 13h5l1 3h6l1-3h5"],
};

/**
 * @param {keyof typeof PATHS} name
 * @param {number} [size]
 * @returns {SVGElement}
 */
export function icon(name, size = 20) {
  const paths = PATHS[name] || PATHS.alert;
  return svg(
    "svg",
    {
      viewBox: "0 0 24 24",
      width: size,
      height: size,
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 2,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
      focusable: "false",
    },
    ...paths.map((d) => svg("path", { d })),
  );
}
