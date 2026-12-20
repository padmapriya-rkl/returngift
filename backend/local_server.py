"""Run the Lambda locally so the frontend can talk to it before deploying.

    python local_server.py            # fake mode: no AWS needed
    (frontend/.env)  VITE_API_URL=http://localhost:8000

It turns each HTTP request into the same event shape API Gateway (HTTP API) sends.
"""
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

os.environ.setdefault("USE_FAKE", "1")
import lambda_function  # noqa: E402  (must import after setting USE_FAKE)


class Handler(BaseHTTPRequestHandler):
    def _handle(self, method):
        url = urlparse(self.path)
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length).decode("utf-8") if length else None
        event = {
            "rawPath": url.path,
            "queryStringParameters": {k: v[0] for k, v in parse_qs(url.query).items()} or None,
            "requestContext": {"http": {"method": method}},
            "headers": {k.lower(): v for k, v in self.headers.items()},
            "body": body,
            "isBase64Encoded": False,
        }
        result = lambda_function.lambda_handler(event, None)
        self.send_response(result["statusCode"])
        for k, v in result["headers"].items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(result["body"].encode("utf-8"))

    def do_GET(self):
        self._handle("GET")

    def do_POST(self):
        self._handle("POST")

    def do_PUT(self):
        self._handle("PUT")

    def do_DELETE(self):
        self._handle("DELETE")

    def do_OPTIONS(self):
        self._handle("OPTIONS")


if __name__ == "__main__":
    mode = "FAKE (no AWS)" if os.environ.get("USE_FAKE") == "1" else "REAL AWS"
    print(f"ReturnGift local API on http://localhost:8000  [{mode}]")
    ThreadingHTTPServer(("localhost", 8000), Handler).serve_forever()
