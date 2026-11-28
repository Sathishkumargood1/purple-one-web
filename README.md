# Purple One web viewer (read-only)

Plain HTML, CSS and JavaScript (ES modules). No framework, no build step, no npm. Rules: `docs/rules/web.md`, `docs/rules/security.md` (Web viewer section).

## Run locally
Preview with fake data (no backend needed):

    python3 web/dev/mock_server.py        # open http://localhost:8000/
    # fake sign-in: owner@demo.test / Demo@123456, PIN 1234 (mock only)

With the real backend (after the web endpoints exist):

    cd web && python3 -m http.server 3000      # page on http://localhost:3000
    # API: uvicorn main:app on :8000 with ALLOWED_ORIGINS=http://localhost:3000 and the cookie Secure flag off (local HTTP only)

`localhost:3000` and `localhost:8000` are the same site, so SameSite=Strict cookies behave as in production.

## Deploy (Cloudflare Pages)
1. `cp web/config.production.js web/config.js` and set the real API host (HTTPS).
2. Put the same API origin in `web/_headers` (`connect-src`).
3. Publish the `web/` folder WITHOUT `dev/`. Check: `python3 tools/check_web.py web`.
4. API side: `ALLOWED_ORIGINS=https://app.<domain>`, cookies Secure on, CORS allow header `X-PO-Web`.

## API contract the page expects (backend NOT built yet, see ROADMAP 31)
All calls: `credentials: include`, header `X-PO-Web: 1`. Cookies are set by the server (`HttpOnly; Secure; SameSite=Strict`), never read by JavaScript.

| Call | Answer |
|---|---|
| `POST /api/v2/web/login` `{email, password}` | `200 {businesses:[{id,name}]}` + short pending cookie. 401 wrong, 403 `ACCOUNT_LOCKED` / `ACCOUNT_BLOCKED` / `OWNER_ONLY`, 429 |
| `POST /api/v2/web/verify-pin` `{businessId, pin}` | `200` + session cookies. Same error kinds. The chosen business is checked against the user's memberships on the server |
| `GET /api/v2/web/me` | `{userName, businessName, businessType, role, permissions[]}` (401 when nobody is signed in) |
| `GET /api/v2/web/summary` | `{salesTodayPaise, toReceivePaise, toPayPaise, cashInHandPaise}` (a field the person may not see is omitted) |
| `POST /api/v2/web/ping` | `204`, extends the 15 minute idle time (never the 8 hour limit) |
| `POST /api/v2/web/logout` | `204`, refresh token revoked |
| `GET /api/v2/enterprise/mandi/bills?limit=5` | existing endpoint, must accept the web token (read-only allow-list); keyset cursor in `X-Next-Cursor` |
| `GET /api/v2/web/product-names?ids=a,b` | `{names:{productId: name}}`, own business only, at most 50 UUIDs; for old bills without a stored product name |
| Existing GET endpoints used by the Phase 1 pages (read-only allow-list) | `mandi/bills`, `mandi/bills/{id}`, `mandi/ledger/balances`, `mandi/ledger/{party}`, `mandi/cashbook`, `mandi/expenses`, `mandi/pnl/daily`, `mandi/gst/summary` (needs `report.data_export`), `enterprise/business-profile` |
| Phase 2 / 3 GET endpoints (read-only allow-list) | `mandi/books/day-book`, `books/trial-balance`, `books/balance-sheet`, `reports/item-pnl`, `reports/average-rates`, `reports/driver-bills`, `ageing`, `advances`, `payments`, `stock/open`, `enterprise/parties`, `products`, `vehicles`, `mandi/crates/inventory` |

Money is always integer paise. Business type codes in `js/registry.js` are lower case; confirm them against the backend when the endpoints are built.

## Not verified yet
Real backend, real nginx / Cloudflare headers, cross-browser (only Chromium tried), screen reader test, tenant isolation and token-confusion tests (they belong to the backend work).
