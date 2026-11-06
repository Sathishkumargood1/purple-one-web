// Reads config.js once and checks it. The API address must be HTTPS, except for localhost.
import { CONFIG } from "../../config.js";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

function readEnv() {
  try {
    const url = new URL(CONFIG.apiBase);
    const isLocal = LOCAL_HOSTS.has(url.hostname);
    if (url.protocol !== "https:" && !(isLocal && url.protocol === "http:")) {
      return { ok: false, apiBase: "" };
    }
    return { ok: true, apiBase: url.origin };
  } catch {
    return { ok: false, apiBase: "" };
  }
}

/** @type {{ok: boolean, apiBase: string}} */
export const env = Object.freeze(readEnv());
