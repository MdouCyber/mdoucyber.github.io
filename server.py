"""Small standard-library development server with locale route fallback."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent


class SiteHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        route = self.path.split("?", 1)[0]
        parts = [part for part in route.split("/") if part]
        if parts and parts[0] in {"fr", "en", "ar"}:
            self.path = "/index.html"
        super().do_GET()


if __name__ == "__main__":
    print("HANANA VISION running at http://localhost:8000/fr/")
    ThreadingHTTPServer(("127.0.0.1", 8000), SiteHandler).serve_forever()
