"""Small standard-library preview server: serves the same static files as the live site."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent


class SiteHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")  # always preview the latest edit
        super().end_headers()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    print(f"HANANA VISION running at http://localhost:{port}/fr/")
    ThreadingHTTPServer(("127.0.0.1", port), partial(SiteHandler, directory=str(ROOT))).serve_forever()
