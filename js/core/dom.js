// The only way pages build HTML. Everything from the API is set as TEXT, never as markup.
// There is no innerHTML here on purpose (tools/check_web.py fails the build if it appears anywhere).

const BLOCKED_ATTRIBUTE = /^(on|style$|srcdoc$|formaction$)/i;

/**
 * Create an element.
 * props: class, text, on: {event: handler}, any other key is set as an attribute.
 * Event attributes, style attributes and non-hash links are refused.
 * @param {string} tag
 * @param {Record<string, any>} [props]
 * @param {...any} children Nodes, strings, numbers, or arrays of them. null/false are skipped.
 * @returns {HTMLElement}
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  applyProps(el, props);
  appendAll(el, children);
  return el;
}

/**
 * Create an SVG element.
 * @param {string} tag
 * @param {Record<string, string|number>} [attrs]
 * @param {...Element} children
 * @returns {SVGElement}
 */
export function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (BLOCKED_ATTRIBUTE.test(name)) throw new Error("Attribute not allowed");
    el.setAttribute(name, String(value));
  }
  appendAll(el, children);
  return el;
}

function applyProps(el, props) {
  for (const [key, value] of Object.entries(props || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "class") {
      el.className = String(value);
    } else if (key === "text") {
      el.textContent = String(value);
    } else if (key === "on") {
      for (const [eventName, handler] of Object.entries(value)) {
        el.addEventListener(eventName, handler);
      }
    } else {
      if (BLOCKED_ATTRIBUTE.test(key)) throw new Error("Attribute not allowed");
      if (key === "href" && !String(value).startsWith("#")) throw new Error("Only in-app links are allowed");
      el.setAttribute(key, value === true ? "" : String(value));
    }
  }
}

function appendAll(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

/** Remove every child of a node. */
export function clear(node) {
  node.replaceChildren();
}
