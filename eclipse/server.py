import json, os, sys
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
from .models import load_models
from .ledger import Ledger
from .loop import run_loop

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEDGER = Ledger(os.path.join(ROOT, "data", "ledger.db"))

class H(BaseHTTPRequestHandler):
    def _json(self, obj, code=200):
        b = json.dumps(obj).encode()
        self.send_response(code); self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

    def do_GET(self):
        u = urlparse(self.path); q = parse_qs(u.query)
        if u.path == "/":
            b = open(os.path.join(ROOT, "ui", "index.html"), "rb").read()
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
        elif u.path == "/api/ledger":
            self._json({"bets": LEDGER.bets(), "weights": LEDGER.weights()})
        elif u.path == "/api/run":
            domain = q.get("domain", ["global opportunities"])[0][:300]
            models = load_models(os.path.join(ROOT, "config.json"), mock=q.get("mock", ["1"])[0] == "1")
            self.send_response(200); self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-cache"); self.end_headers()
            try:
                for e in run_loop(domain, models, LEDGER):
                    self.wfile.write(f"data: {json.dumps(e)}\n\n".encode()); self.wfile.flush()
                self.wfile.write(b"data: {\"type\":\"done\"}\n\n"); self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError): pass
        else: self._json({"error": "not found"}, 404)

    def do_POST(self):
        if self.path == "/api/resolve":
            d = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
            ok = LEDGER.resolve(int(d["id"]), bool(d["hit"]))
            self._json({"ok": ok, "weights": LEDGER.weights()})
        else: self._json({"error": "not found"}, 404)

    def log_message(self, *a): pass

def main():
    port = int(os.environ.get("PORT", 8765))
    print(f"Eclipse engine on http://127.0.0.1:{port}  (mock models unless you untick Mock in the UI)")
    ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()

if __name__ == "__main__": main()
