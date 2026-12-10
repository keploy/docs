// Minimal static server serving the built Docusaurus site under /docs/ so
// Playwright e2e tests exercise the exact production HTML/JS/CSS bundle with
// the same baseUrl (/docs/) that CloudFront + S3 serve in production.
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.DOCS_E2E_PORT || 4321);
const BUILD_DIR = path.resolve(
  process.env.DOCS_E2E_BUILD_DIR || path.join(__dirname, "..", "..", "build")
);
const BASE_PATH = "/docs";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

function resolveFile(urlPathname) {
  const clean = decodeURIComponent(urlPathname.split("?")[0]);
  if (clean === "/" || clean === BASE_PATH) {
    return path.join(BUILD_DIR, "index.html");
  }
  if (!clean.startsWith(`${BASE_PATH}/`)) {
    return null;
  }
  const rel = clean.slice(BASE_PATH.length + 1);
  const candidate = path.resolve(BUILD_DIR, rel);
  if (!candidate.startsWith(BUILD_DIR)) {
    return null;
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }
  const withIndex = path.join(candidate, "index.html");
  if (fs.existsSync(withIndex) && fs.statSync(withIndex).isFile()) {
    return withIndex;
  }
  return null;
}

const server = http.createServer((req, res) => {
  const file = resolveFile(req.url || "/docs/");
  if (!file) {
    const notFoundFile = path.join(BUILD_DIR, "404.html");
    if (fs.existsSync(notFoundFile) && fs.statSync(notFoundFile).isFile()) {
      res.writeHead(404, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      });
      fs.createReadStream(notFoundFile).pipe(res);
      return;
    }
    res.writeHead(404, {"Content-Type": "text/plain; charset=utf-8"});
    res.end("Not found");
    return;
  }
  const ext = path.extname(file).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    "Cache-Control": "no-store",
  });
  fs.createReadStream(file).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`docs-e2e-server listening on http://127.0.0.1:${PORT}/docs/`);
});
