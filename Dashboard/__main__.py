"""Serve the dashboard on the IPv4 loopback interface."""
import argparse
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

from Dashboard.status import SLUG, snapshot
from Dashboard.planning import planning_snapshot

STATIC = Path(__file__).with_name("static")
ASSETS = {
    "/": ("index.html", "text/html"),
    "/dashboard.css": ("dashboard.css", "text/css"),
    "/dashboard.js": ("dashboard.js", "text/javascript"),
}
API = {"/api/status": snapshot, "/api/planning": planning_snapshot}


class DashboardServer(HTTPServer):
    def __init__(self, config):
        self.config = config
        self.assets = {
            url: (kind, (STATIC / name).read_bytes()) for url, (name, kind) in ASSETS.items()
        }
        super().__init__(("127.0.0.1", config.port), DashboardHandler)

    def get_request(self):
        connection, address = super().get_request()
        connection.settimeout(3)
        return connection, address

    def handle_error(self, request, client_address):
        # A disconnected browser or an internal exception must not dump source paths.
        return


class DashboardHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def respond(self, code, mime, body, *, allow=None):
        self.send_response(code)
        self.send_header("Content-Type", f"{mime}; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy",
                         "default-src 'none'; script-src 'self'; style-src 'self'; "
                         "connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
        if allow:
            self.send_header("Allow", allow)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_GET(self):
        hosts = self.headers.get_all("Host", [])
        port = self.server.server_port
        accepted = {f"127.0.0.1:{port}", f"localhost:{port}"}
        if port == 80:
            accepted.update(("127.0.0.1", "localhost"))
        if (len(hosts) != 1 or hosts[0].lower() not in accepted
                or self.headers.get("Sec-Fetch-Site") in {"cross-site", "same-site"}):
            self.respond(403, "text/plain", b"Forbidden")
        elif self.path in self.server.assets:
            kind, body = self.server.assets[self.path]
            self.respond(200, kind, body)
        elif self.path in API:
            try:
                body = json.dumps(API[self.path](self.server.config)).encode("utf-8")
            except Exception:
                self.respond(503, "application/json", b'{"error":"Status temporarily unavailable"}')
            else:
                self.respond(200, "application/json", body)
        else:
            self.respond(404, "text/plain", b"Not found")

    do_HEAD = do_GET

    def send_error(self, code, message=None, explain=None):
        if code == 501:
            self.respond(405, "text/plain", b"Method not allowed", allow="GET, HEAD")
        else:
            self.respond(code, "text/plain", b"Invalid request")


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root", type=Path, default=Path(__file__).resolve().parent.parent)
    parser.add_argument("--channel", default="canal-historia")
    parser.add_argument("--episode", default="guerra-dos-emus")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--stale-after", type=int, default=3600, metavar="SECONDS")
    parser.add_argument("--planning-stale-days", type=int, default=7, metavar="DAYS")
    parser.add_argument("--include-art-worktree", action="store_true",
                        help="read metadata for ART-BATCH-011/012 from sibling Video Craft Art")
    parser.add_argument("--include-studio-deliveries", action="store_true",
                        help="check fixed delivery paths in the coordinator and sibling worktrees")
    parser.add_argument("--process-pid", type=int)
    parser.add_argument("--process-exe", type=Path)
    config = parser.parse_args(argv)
    if not all(SLUG.fullmatch(value) for value in (config.channel, config.episode)):
        parser.error("channel and episode must be lowercase IDs containing letters, digits and hyphens")
    if not 0 <= config.port <= 65535 or config.stale_after < 1 or config.planning_stale_days < 1:
        parser.error("invalid port or stale threshold")
    if (config.process_pid is None) != (config.process_exe is None):
        parser.error("--process-pid and --process-exe must be set together")
    if config.process_pid is not None and (not 0 < config.process_pid <= 2**31 - 1
                                          or not config.process_exe.is_absolute()):
        parser.error("a positive PID and absolute executable path are required")
    try:
        config.source_root = config.source_root.resolve()
        if config.process_exe is not None:
            config.process_exe = config.process_exe.resolve()
    except (OSError, RuntimeError):
        parser.error("a configured path could not be resolved")
    if config.include_art_worktree and config.source_root.name != "Video Craft":
        parser.error("--include-art-worktree requires the coordinator's Video Craft source root")
    if config.include_studio_deliveries and config.source_root.name != "Video Craft":
        parser.error("--include-studio-deliveries requires the coordinator's Video Craft source root")
    return config


def main():
    config = parse_args()
    try:
        with DashboardServer(config) as server:
            print(f"Video Craft dashboard: http://127.0.0.1:{server.server_port}/", flush=True)
            server.serve_forever()
    except KeyboardInterrupt:
        pass
    except OSError:
        raise SystemExit("Could not start the dashboard. Check whether the loopback port is available.") from None


if __name__ == "__main__":
    main()
