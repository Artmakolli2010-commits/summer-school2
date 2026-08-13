/* ============================================
   Lumen — Backend server (Node.js)
   ============================================
   - Serves the website files (index.html, style.css, script.js)
   - Has an /api/ask endpoint that calls OpenRouter SERVER-SIDE,
     so the API key never reaches the visitor's browser.
   ============================================ */

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 8080;

// API key lives ONLY here on the server (never sent to the browser).
// You can override it with an environment variable if you prefer:
//   set OPENROUTER_API_KEY=your-key  (Windows)  or  export OPENROUTER_API_KEY=your-key (Mac/Linux)
const API_KEY = process.env.OPENROUTER_API_KEY || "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";
const MODEL = "openai/gpt-4o-mini";

// Which file extension maps to which content type
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

// --- Send a JSON response helper ---
function sendJSON(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}

// --- Read the request body ---
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

// --- Ask OpenRouter and return the answer ---
async function askAI(question) {
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "user", content: question }],
    }),
  });

  if (!response.ok) {
    throw new Error("OpenRouter error: " + response.status);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

// --- Serve a static file ---
function serveStatic(res, filePath) {
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("404 — Not found");
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(content);
  });
}

// --- Main server ---
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  // API endpoint: the frontend posts the question here
  if (url.pathname === "/api/ask" && req.method === "POST") {
    const body = await readBody(req);

    let question;
    try {
      question = JSON.parse(body).question;
    } catch {
      return sendJSON(res, 400, { error: "Bad request" });
    }

    if (!question || !question.trim()) {
      return sendJSON(res, 400, { error: "Empty question" });
    }

    try {
      const answer = await askAI(question.trim());
      return sendJSON(res, 200, { answer });
    } catch (err) {
      console.error(err);
      return sendJSON(res, 500, { error: "Something went wrong, try again." });
    }
  }

  // Serve the website files
  let filePath = url.pathname === "/" ? "/index.html" : url.pathname;
  // Prevent path traversal (e.g. "../../secret")
  filePath = path.normalize(filePath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(__dirname, filePath);
  serveStatic(res, fullPath);
});

server.listen(PORT, () => {
  console.log("Lumen running at http://localhost:" + PORT);
});
