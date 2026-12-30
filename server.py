#!/usr/bin/env python3
"""Optional, single-store state sync API. Python 3 standard library only."""
import hmac
import json
import mimetypes
import os
import sqlite3
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

APP_DIR = Path(__file__).resolve().parent
if not (APP_DIR / "index.html").is_file():
    APP_DIR = APP_DIR.parent
API = "/api/state"
MAX_BYTES = 20 * 1024 * 1024
KEEP_REVISIONS = 20
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; "
       "connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; "
       "form-action 'self'; frame-ancestors 'none'")
STATIC = {"/": "index.html", "/index.html": "index.html", "/core.js": "core.js",
          "/style.css": "style.css", "/ui.js": "ui.js", "/vault.js": "vault.js", "/manifest.json": "manifest.json",
          "/manifest.webmanifest": "manifest.webmanifest", "/sw.js": "sw.js",
          "/service-worker.js": "service-worker.js", "/icon-192.png": "icon-192.png",
          "/icon-512.png": "icon-512.png", "/icon-180.png": "icon-180.png",
          "/logo-monkey.jpg": "logo-monkey.jpg", "/apple-touch-icon.png": "apple-touch-icon.png",
          "/icon.svg": "icon.svg", "/icons/icon-192.png": "icons/icon-192.png",
          "/icons/icon-512.png": "icons/icon-512.png", "/icons/icon.svg": "icons/icon.svg"}


def init(db):
    db.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with closing(sqlite3.connect(db)) as conn, conn:
        conn.execute("PRAGMA journal_mode = WAL")
        conn.execute("CREATE TABLE IF NOT EXISTS store (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, payload TEXT)")
        conn.execute("INSERT OR IGNORE INTO store VALUES (1, 0, NULL)")
        # Additive: databases created by earlier versions keep working unchanged.
        conn.execute("CREATE TABLE IF NOT EXISTS history (revision INTEGER PRIMARY KEY, payload TEXT, "
                     "replaced_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')))")


def read_state(db):
    with closing(sqlite3.connect(db, timeout=10)) as conn:
        revision, data = conn.execute("SELECT revision, payload FROM store WHERE id=1").fetchone()
    return {"revision": revision, "data": json.loads(data) if data is not None else None}


def valid_state(data):
    """Minimum schema guard; the application validates detailed business invariants."""
    return (isinstance(data, dict) and type(data.get("schema")) is int and data["schema"] == 1
            and all(isinstance(data.get(k), list) for k in ("products", "clients", "sales",
                    "entries", "movements", "imports", "legacyEntries", "financeCatalog"))
            and isinstance(data.get("catalog"), dict)
            and all(isinstance(data["catalog"].get(k), list) for k in ("brands", "models")))


def write_state(db, revision, data):
    """Compare-and-swap, transaction protects concurrent devices from overwrites."""
    payload = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    with closing(sqlite3.connect(db, timeout=10)) as conn, conn:
        conn.execute("BEGIN IMMEDIATE")
        actual = conn.execute("SELECT revision FROM store WHERE id=1").fetchone()[0]
        if actual != revision:
            return False, {"error": "revision_conflict", "revision": actual}
        # Keep the state being replaced: a wrong upload can be undone by the administrator.
        conn.execute("INSERT OR REPLACE INTO history (revision, payload) "
                     "SELECT revision, payload FROM store WHERE id=1 AND payload IS NOT NULL")
        conn.execute("DELETE FROM history WHERE revision <= ?", (actual - KEEP_REVISIONS,))
        actual += 1
        conn.execute("UPDATE store SET revision = ?, payload = ? WHERE id=1", (actual, payload))
    return True, {"revision": actual, "data": data}


TYPES = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
         ".png": "image/png", ".jpg": "image/jpeg"}


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    timeout = 30  # seconds; a stalled connection must not hold a thread forever

    def _send(self, status, body=b"", content_type="application/json; charset=utf-8", cache="no-store", head=False):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Security-Policy", CSP)
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()")
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True
        if not head:
            self.wfile.write(body)

    def _json(self, status, value, head=False):
        self._send(status, json.dumps(value, ensure_ascii=False, allow_nan=False).encode("utf-8"), head=head)

    def _authorized(self):
        supplied = self.headers.get("Authorization", "")
        if not hmac.compare_digest(supplied.encode("utf-8"), ("Bearer " + self.server.token).encode("utf-8")):
            self._json(401, {"error": "unauthorized"})
            return False
        # Reject browser writes from other origins even if a token leaked into a form.
        origin = self.headers.get("Origin")
        if origin:
            host = self.headers.get("Host", "")
            if self.server.origin:
                accepted = origin == self.server.origin
            else:
                accepted = origin in ("https://" + host, "http://" + host)
            if not accepted:
                self._json(403, {"error": "origin_not_allowed"})
                return False
        return True

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == API:
            if self._authorized():
                try:
                    self._json(200, read_state(self.server.db))
                except sqlite3.Error:
                    self._json(503, {"error": "database_unavailable"})
            return
        self._static(path)

    def do_HEAD(self):
        path = urlsplit(self.path).path
        if path == API:
            self._json(405, {"error": "method_not_allowed"}, head=True)
            return
        self._static(path, head=True)

    def _static(self, path, head=False):
        name = STATIC.get(path)
        if not name:
            self._json(404, {"error": "not_found"}, head=head)
            return
        file = APP_DIR / name
        if not file.is_file():
            self._json(404, {"error": "not_found"}, head=head)
            return
        # Tabela fixa: no Windows, o registro pode dizer que .js é texto comum, e o navegador recusa o arquivo.
        content_type = TYPES.get(file.suffix) or mimetypes.guess_type(str(file))[0] or "application/octet-stream"
        if file.suffix in (".js", ".css", ".html", ".json", ".webmanifest", ".svg"):
            content_type += "; charset=utf-8"
        if file.suffix == ".webmanifest":
            content_type = "application/manifest+json; charset=utf-8"
        self._send(200, file.read_bytes(), content_type, "no-cache", head=head)

    def do_PUT(self):
        if urlsplit(self.path).path != API:
            self._json(404, {"error": "not_found"})
            return
        if not self._authorized():
            return
        if self.headers.get_content_type() != "application/json" or self.headers.get("Transfer-Encoding"):
            self._json(415, {"error": "application_json_required"})
            return
        try:
            length = int(self.headers.get("Content-Length", ""))
        except ValueError:
            self._json(411, {"error": "content_length_required"})
            return
        if length <= 0 or length > MAX_BYTES:
            self._json(413, {"error": "payload_size_invalid"})
            return
        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"), parse_constant=lambda _: (_ for _ in ()).throw(ValueError()))
            revision = body.get("revision")
            data = body.get("data")
            if type(revision) is not int or revision < 0 or revision > 2**53 - 2 or not valid_state(data):
                raise ValueError()
        except (TimeoutError, ConnectionError):
            self.close_connection = True
            return
        except (ValueError, UnicodeError, AttributeError, RecursionError):
            self._json(400, {"error": "invalid_body"})
            return
        try:
            ok, result = write_state(self.server.db, revision, data)
            self._json(200 if ok else 409, result)
        except (sqlite3.Error, OverflowError):
            self._json(503, {"error": "database_unavailable"})
        except (ValueError, RecursionError):
            self._json(400, {"error": "invalid_body"})

    def do_OPTIONS(self):
        self._json(405, {"error": "same_origin_only"})

    def do_POST(self):
        self._json(405, {"error": "method_not_allowed"})

    def do_DELETE(self):
        self._json(405, {"error": "method_not_allowed"})

    def log_message(self, fmt, *args):
        # Avoid leaking URLs/query strings in request logs; never log request body.
        print("sync request", getattr(self, "command", None), self.client_address[0], flush=True)


def main():
    token = os.environ.get("MONKEY_SYNC_TOKEN", "")
    if len(token) < 32:
        raise SystemExit("Set MONKEY_SYNC_TOKEN to a random secret of at least 32 characters.")
    port = int(os.environ.get("MONKEY_SYNC_PORT", "8080"))
    db = Path(os.environ.get("MONKEY_SYNC_DB", str(Path.home() / ".monkey-sync" / "state.sqlite3"))).expanduser().resolve()
    if db == APP_DIR or APP_DIR in db.parents:
        raise SystemExit("Database must live outside the application directory.")
    os.umask(0o077)
    init(db)
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.db = db
    server.token = token
    server.origin = os.environ.get("MONKEY_SYNC_ORIGIN", "").rstrip("/")
    print(f"Local-only sync server: http://127.0.0.1:{port} (use HTTPS reverse proxy in production).", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
