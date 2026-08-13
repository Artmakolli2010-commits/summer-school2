""" ============================================
    Lumen — Backend server (Python, stdlib only)
    ============================================
    - Serves the website files (index.html, style.css, script.js)
    - Has an /api/ask endpoint that calls OpenRouter SERVER-SIDE,
      so the API key never reaches the visitor's browser.

    Run it with:   python server.py
    Then open:     http://localhost:8080
    ============================================ """

import json
import os
import urllib.request
import urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = 8080
MODEL = "openai/gpt-4o-mini"

# API key lives ONLY here on the server (never sent to the browser).
# You can override it with an environment variable if you prefer:
#   set OPENROUTER_API_KEY=...  (Windows)  /  export OPENROUTER_API_KEY=... (Mac/Linux)
API_KEY = os.environ.get("OPENROUTER_API_KEY") or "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"

BASE_DIR = Path(__file__).resolve().parent

MIME = {
    ".html": "text/html; charset=utf-8",
    ".css":  "text/css; charset=utf-8",
    ".js":   "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png":  "image/png",
    ".jpg":  "image/jpeg",
    ".svg":  "image/svg+xml",
    ".ico":  "image/x-icon",
}


def ask_ai(question: str) -> str:
    """Call OpenRouter and return the assistant's answer text."""
    payload = json.dumps({
        "model": MODEL,
        "messages": [{"role": "user", "content": question}],
    }).encode("utf-8")

    req = urllib.request.Request(
        "https://openrouter.ai/api/v1/chat/completions",
        data=payload,
        headers={
            "Authorization": "Bearer " + API_KEY,
            "Content-Type": "application/json",
        },
        method="POST",
    )

    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    return data["choices"][0]["message"]["content"]


class Handler(BaseHTTPRequestHandler):

    def _send_json(self, status, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        # AI endpoint: the frontend posts the question here
        if self.path == "/api/ask":
            length = int(self.headers.get("Content-Length", 0))
            raw = self.rfile.read(length)
            try:
                question = json.loads(raw).get("question", "").strip()
            except Exception:
                return self._send_json(400, {"error": "Bad request"})

            if not question:
                return self._send_json(400, {"error": "Empty question"})

            try:
                answer = ask_ai(question)
                return self._send_json(200, {"answer": answer})
            except Exception as e:
                print("ERROR:", e)
                return self._send_json(500, {"error": "Something went wrong, try again."})

        return self._send_json(404, {"error": "Not found"})

    def do_GET(self):
        # Serve the website files
        path = self.path
        if path == "/":
            path = "/index.html"
        rel = path.lstrip("/")
        if ".." in rel or not rel:  # block path traversal
            self.send_error(403)
            return

        file_path = BASE_DIR / rel
        if not file_path.is_file():
            self.send_error(404)
            return

        ext = file_path.suffix.lower()
        body = file_path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", MIME.get(ext, "application/octet-stream"))
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        pass  # keep the console quiet


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"Lumen running at http://localhost:{PORT}")
    server.serve_forever()
