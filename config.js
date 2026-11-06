// Local settings (committed). On deploy, config.production.js is copied over this file.
// Nothing secret belongs here: this file is public to every visitor.
export const CONFIG = Object.freeze({
  // Address of the Purple One API. Must be https:// except for localhost.
  apiBase: "http://localhost:8000",
});
