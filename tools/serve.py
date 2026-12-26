#!/usr/bin/env python3
"""Serve the built site locally. usage: serve.py <port> <build dir>

Threaded (parallel audit loads don't drop connections) and bound to 127.0.0.1 only.
Unknown paths get <build dir>/404.html with HTTP status 404, the way static hosts behave,
so the 404 page can be checked locally.
"""
import functools, http.server, os, sys


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 512
    daemon_threads = True


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    # Rebuilds replace files under the same URLs. Without a Cache-Control header browsers reuse a page from
    # their own cache for a while (about 10% of its age) and keep showing the old version after a rebuild
    # (owner saw stale pages twice, 2026-11-10). no-cache = always ask; unchanged files still answer 304 fast.
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_error(self, code, message=None, explain=None):
        page = os.path.join(self.directory, "404.html")
        if code == 404 and os.path.isfile(page):
            with open(page, "rb") as f:
                body = f.read()
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)
            return
        super().send_error(code, message, explain)


if len(sys.argv) != 3:
    sys.exit(__doc__)
Server(("127.0.0.1", int(sys.argv[1])), functools.partial(Handler, directory=sys.argv[2])).serve_forever()
