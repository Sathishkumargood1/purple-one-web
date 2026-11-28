#!/usr/bin/env python3
"""Local preview server for the web viewer. NEVER deploy or run this in production.

It serves the files of web/ and a FAKE API on one address (default http://127.0.0.1:8000), using only the
Python standard library. The fake API mimics the contract in web/README.md so the login and dashboard can be
seen and clicked before the real backend endpoints exist.

Fake sign-in (not a real account): owner@example.com / Demo@123456, PIN 1234.
Run:  python3 web/dev/mock_server.py   then open http://localhost:8000/
"""
import json
import mimetypes
import os
import secrets
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

HOST = "127.0.0.1"
PORT = int(os.environ.get("MOCK_PORT", "8000"))
WEB_ROOT = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
ALLOWED_ORIGIN = "http://localhost:3000"   # the page served by `python -m http.server 3000`
DEMO_EMAIL, DEMO_PASSWORD, DEMO_PIN = "owner@example.com", "Demo@123456", "1234"
MAX_BODY = 4096

CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; "
       "connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'")

BUSINESSES = [
    {"id": "11111111-1111-4111-8111-111111111111", "name": "Sri Murugan Mandi"},
    {"id": "22222222-2222-4222-8222-222222222222", "name": "Murugan Traders"},
]
PERMISSIONS = ["mandi.bill.view", "mandi.pnl.view", "mandi.cashbook.view", "mandi.charges.view"]
BILLS = [
    {"billId": "b5", "billNumber": "S-2026-00231", "billType": "CUSTOMER_SALE", "partyName": "Kumar Vegetables",
     "totalPaise": 18450000, "createdAt": "2026-11-06T04:10:00Z", "cancelled": False, "paymentIntent": "PAID"},
    {"billId": "b4", "billNumber": "F-2026-00118", "billType": "FARMER_SETTLEMENT", "partyName": "Ramasamy",
     "totalPaise": 9215050, "createdAt": "2026-11-06T03:25:00Z", "cancelled": False, "paymentIntent": "CREDIT"},
    {"billId": "b3", "billNumber": "S-2026-00230", "billType": "CUSTOMER_SALE", "partyName": "Anbu Fruit Mart",
     "totalPaise": 4207500, "createdAt": "2026-11-05T12:40:00Z", "cancelled": False, "paymentIntent": "CREDIT"},
    {"billId": "b2", "billNumber": "CN-2026-00007", "billType": "CUSTOMER_CREDIT_NOTE", "partyName": "Anbu Fruit Mart",
     "totalPaise": 150000, "createdAt": "2026-11-05T09:05:00Z", "cancelled": False, "paymentIntent": "CREDIT"},
    {"billId": "b1", "billNumber": "S-2026-00229", "billType": "CUSTOMER_SALE", "partyName": None,
     "totalPaise": 99900, "createdAt": "2026-11-04T15:00:00Z", "cancelled": True, "paymentIntent": "PENDING"},
]

_lock = threading.Lock()
_sessions = set()
_pending = set()
_failed = {"count": 0}


class Handler(BaseHTTPRequestHandler):
    server_version = "PurpleOneMock"

    def log_message(self, fmt, *args):   # keep the console quiet: no request data is printed
        return

    # ---------- helpers ----------
    def _cookie(self, name):
        for part in (self.headers.get("Cookie") or "").split(";"):
            key, _, value = part.strip().partition("=")
            if key == name:
                return value
        return None

    def _send(self, status, body=None, headers=None, content_type="application/json"):
        payload = b"" if body is None else (body if isinstance(body, bytes) else json.dumps(body).encode("utf-8"))
        self.send_response(status)
        origin = self.headers.get("Origin")
        if origin == ALLOWED_ORIGIN:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Access-Control-Allow-Credentials", "true")
            self.send_header("Vary", "Origin")
        if status != 204:                      # a 204 answer carries no body and no body headers
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", CSP)
        for name, value in (headers or {}).items():
            self.send_header(name, value)
        self.end_headers()
        if payload and self.command != "HEAD":
            self.wfile.write(payload)

    def _error(self, status, code=None):
        self._send(status, {"detail": {"code": code, "message": "Mock error"} if code else "Mock error"})

    def _json_body(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return None
        if length < 0 or length > MAX_BODY:
            return None
        try:
            data = json.loads(self.rfile.read(length) or b"{}")
        except ValueError:
            return None
        return data if isinstance(data, dict) else None

    def _signed_in(self):
        token = self._cookie("po_web")
        with _lock:
            return token in _sessions

    # ---------- verbs ----------
    def do_OPTIONS(self):
        origin = self.headers.get("Origin")
        if origin != ALLOWED_ORIGIN:
            return self._error(403)
        self._send(204, None, {
            "Access-Control-Allow-Methods": "GET, POST",
            "Access-Control-Allow-Headers": "Content-Type, X-PO-Web, Accept",
            "Access-Control-Max-Age": "600",
        })

    def do_GET(self):
        path = urlsplit(self.path).path
        if path.startswith("/api/v2/"):
            return self._api_get(path)
        self._static(path)

    def do_HEAD(self):
        self.do_GET()

    def do_POST(self):
        path = urlsplit(self.path).path
        if not path.startswith("/api/v2/"):
            return self._error(404)
        if self.headers.get("X-PO-Web") != "1":
            return self._error(403)
        body = self._json_body()
        if body is None:
            return self._error(422)

        if path == "/api/v2/web/login":
            with _lock:
                if _failed["count"] >= 5:
                    return self._error(403, "ACCOUNT_LOCKED")
                ok = body.get("email") == DEMO_EMAIL and body.get("password") == DEMO_PASSWORD
                _failed["count"] = 0 if ok else _failed["count"] + 1
                if not ok:
                    return self._error(401)
                token = secrets.token_urlsafe(24)
                _pending.add(token)
            cookie = f"po_web_pending={token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=300"
            return self._send(200, {"step": "pin", "businesses": BUSINESSES}, {"Set-Cookie": cookie})

        if path == "/api/v2/web/verify-pin":
            pending = self._cookie("po_web_pending")
            with _lock:
                if pending not in _pending:
                    return self._error(401)
                known = {b["id"] for b in BUSINESSES}
                _pending.discard(pending)   # the real server spends the password step on every PIN attempt
                if body.get("businessId") not in known or body.get("pin") != DEMO_PIN:
                    _failed["count"] += 1
                    return self._error(403, "ACCOUNT_LOCKED") if _failed["count"] >= 5 else self._error(401)
                _pending.discard(pending)
                token = secrets.token_urlsafe(24)
                _sessions.add(token)
                _failed["count"] = 0
            cookie = f"po_web={token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800"
            return self._send(200, {"ok": True}, {"Set-Cookie": cookie})

        if path in ("/api/v2/web/ping", "/api/v2/web/logout"):
            if path.endswith("ping") and not self._signed_in():
                return self._error(401)
            if path.endswith("logout"):
                with _lock:
                    _sessions.discard(self._cookie("po_web"))
                return self._send(204, None, {"Set-Cookie": "po_web=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"})
            return self._send(204)

        self._error(405)   # the viewer is read-only: every other write is refused

    # ---------- fake API ----------
    def _api_get(self, path):
        if self.headers.get("X-PO-Web") != "1":
            return self._error(403)
        if not self._signed_in():
            return self._error(401)
        if path == "/api/v2/web/me":
            return self._send(200, {"userName": "Sathish", "businessName": BUSINESSES[0]["name"],
                                    "businessType": "mandi", "role": "owner", "permissions": PERMISSIONS})
        if path == "/api/v2/web/summary":
            return self._send(200, {"salesTodayPaise": 22657500, "toReceivePaise": 148750025,
                                    "toPayPaise": 63120000, "cashInHandPaise": 9845050})
        if path == "/api/v2/enterprise/mandi/bills":
            return self._send(200, BILLS)
        self._error(404)

    # ---------- static files ----------
    def _static(self, path):
        if path in ("", "/"):
            path = "/index.html"
        target = os.path.realpath(os.path.join(WEB_ROOT, path.lstrip("/")))
        inside = target == WEB_ROOT or target.startswith(WEB_ROOT + os.sep)
        blocked = os.path.join(WEB_ROOT, "dev") + os.sep
        if not inside or target.startswith(blocked) or not os.path.isfile(target):
            return self._error(404)
        with open(target, "rb") as handle:
            data = handle.read()
        kind = mimetypes.guess_type(target)[0] or "application/octet-stream"
        if target.endswith(".js"):
            kind = "text/javascript"
        self._send(200, data, content_type=kind)


def main():
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"Mock preview on http://localhost:{PORT}/  (fake data, local only). Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    sys.exit(main())
