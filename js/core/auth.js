// Who is signed in. The session itself is in HttpOnly cookies; here we only keep what the server
// told us about the person (name, business, permissions) in memory. Nothing is written to browser storage.
import * as api from "./api.js";

/**
 * @typedef {{userName: string, businessName: string, businessType: string, role: string, permissions: string[]}} Me
 * @typedef {{id: string, name: string}} BusinessChoice
 */

/** @type {Me|null} */
let me = null;

/** @returns {Me|null} */
export function getMe() {
  return me;
}

export function clearLocal() {
  me = null;
}

/** @param {string} permission */
export function can(permission) {
  return !!me && me.permissions.includes(permission);
}

/**
 * Step 1: email + password. The server answers with the businesses of this user.
 * @returns {Promise<BusinessChoice[]>}
 */
export async function login(email, password, signal) {
  const { data } = await api.post("/api/v2/web/login", { email, password }, { signal, publicCall: true });
  return Array.isArray(data?.businesses) ? data.businesses.map((b) => ({ id: String(b.id), name: String(b.name) })) : [];
}

/** Step 2: PIN for the chosen business. On success the server sets the session cookies. */
export async function verifyPin(businessId, pin, signal) {
  await api.post("/api/v2/web/verify-pin", { businessId, pin }, { signal, publicCall: true });
  return loadMe(signal);
}

/**
 * Ask the server who we are. A 401 here is normal when nobody is signed in, so it is a public call.
 * @returns {Promise<Me>}
 */
export async function loadMe(signal) {
  const { data } = await api.get("/api/v2/web/me", { signal, publicCall: true });
  me = {
    userName: String(data.userName || ""),
    businessName: String(data.businessName || ""),
    businessType: String(data.businessType || "").toLowerCase(),
    role: String(data.role || ""),
    permissions: Array.isArray(data.permissions) ? data.permissions.map(String) : [],
  };
  return me;
}

/** Ends the session on the server (refresh token revoked) and forgets everything here. */
export async function logout() {
  try {
    await api.post("/api/v2/web/logout", {}, { publicCall: true });
  } finally {
    clearLocal();
  }
}
