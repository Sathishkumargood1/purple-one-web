#!/usr/bin/env python3
"""Local static server for the web viewer. NEVER deploy this. Same as `python -m http.server`, but it sends
Cache-Control: no-store so the browser always loads the newest files (no hard refresh after every change).
Run:  python dev/serve.py        (serves web/ on http://localhost:3000, files in dev/ are not served)
"""
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("WEB_PORT", "3000"))
ROOT = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_head(self):
        if self.path.split("?", 1)[0].startswith("/dev"):
            self.send_error(404)
            return None
        return super().send_head()

    def log_message(self, fmt, *args):   # keep the console quiet
        return


def main():
    server = ThreadingHTTPServer(("127.0.0.1", PORT), partial(Handler, directory=ROOT))
    print(f"Web viewer on http://localhost:{PORT}/  (no-store, local only). Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    sys.exit(main())
