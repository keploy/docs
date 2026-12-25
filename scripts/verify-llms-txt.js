// Asserts the llms.txt files docusaurus-plugin-llms writes into the build are
// complete and in step with the docs this pull request ships. The plugin
// regenerates them on every build, so they cannot be committed stale; what a
// green build does not show is a build that silently writes them wrong:
//
//   1. a file missing or empty: llms.txt, llms-full.txt, or one of the
//      per-product pairs listed in docusaurus.config.js productFiles;
//   2. the curated text (content/llms-root.txt, content/llms-full-root.txt)
//      or the usage notice dropped from the file it belongs in;
//   3. a docs page left out of llms.txt: every Markdown copy in the build
//      that is a real page (not a "This page moved" stub) must be linked;
//   4. a docs link in any llms file that does not reach a page of this
//      build: no file, or a moved page's redirect stub instead of the page
//      it moved to.
//
// Usage: node scripts/verify-llms-txt.js <build dir>
const fs = require("fs");
const path = require("path");

const buildDir = process.argv[2] || "build";
const repoRoot = path.join(__dirname, "..");
const DOCS_URL = "https://keploy.io/docs/";
const MOVED_STUB = "# This page moved";

const problems = [];
const read = (rel) => fs.readFileSync(path.join(buildDir, rel), "utf8");
const exists = (rel) => fs.existsSync(path.join(buildDir, rel));

// The per-product directories, read from the plugin options so a product
// added there is checked without touching this script.
function productDirs() {
  const config = fs.readFileSync(
    path.join(repoRoot, "docusaurus.config.js"),
    "utf8"
  );
  const block = config.slice(config.indexOf("productFiles:"));
  const list = block.slice(0, block.indexOf("],"));
  return [...list.matchAll(/dir:\s*["']([^"']+)["']/g)].map((m) => m[1]);
}

// 1. Every llms file exists and is not trivially small.
const llmsFiles = ["llms.txt", "llms-full.txt"];
for (const dir of productDirs()) {
  llmsFiles.push(`${dir}/llms.txt`, `${dir}/llms-full.txt`);
}
for (const rel of llmsFiles) {
  if (!exists(rel)) problems.push(`${rel}: missing from the build`);
  else if (fs.statSync(path.join(buildDir, rel)).size < 500) {
    problems.push(`${rel}: under 500 bytes, so the plugin wrote no page list`);
  }
}
const present = llmsFiles.filter(exists);

// 2. The curated text and the usage notice are in the files they feed.
const {MARKDOWN_NOTICE} = require(path.join(repoRoot, "content/usage-notice"));
const curated = [
  ["llms.txt", "content/llms-root.txt"],
  ["llms-full.txt", "content/llms-full-root.txt"],
];
for (const [rel, source] of curated) {
  if (!exists(rel)) continue;
  const built = read(rel);
  const text = fs.readFileSync(path.join(repoRoot, source), "utf8").trim();
  if (!built.includes(text)) {
    problems.push(`${rel}: does not contain ${source} verbatim`);
  }
  if (!built.includes(MARKDOWN_NOTICE.trim())) {
    problems.push(
      `${rel}: does not contain the usage notice (content/usage-notice.js)`
    );
  }
}

// Markdown copies in the build, split into real pages and moved-page stubs.
function findMarkdown(dir, out = []) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) findMarkdown(abs, out);
    else if (entry.name.endsWith(".md")) out.push(abs);
  }
  return out;
}
const pages = new Set();
const stubs = new Set();
for (const abs of findMarkdown(buildDir)) {
  const rel = path.relative(buildDir, abs).split(path.sep).join("/");
  // Versioned archives (1.0.0/, 2.0.0/) are not the current docs.
  if (/^\d+\.\d+\.\d+\//.test(rel)) continue;
  const head = fs.readFileSync(abs, "utf8").slice(0, 200);
  (head.startsWith(MOVED_STUB) ? stubs : pages).add(rel);
}
if (pages.size === 0) problems.push("no Markdown copies in the build");

// 3. Every real page is linked from llms.txt.
if (exists("llms.txt")) {
  const listed = new Set(
    [
      ...read("llms.txt").matchAll(
        /https:\/\/keploy\.io\/docs\/([^)\s]+\.md)/g
      ),
    ].map((m) => m[1])
  );
  const missing = [...pages].filter((rel) => !listed.has(rel)).sort();
  for (const rel of missing) {
    problems.push(`llms.txt: does not link the page ${DOCS_URL}${rel}`);
  }
}

// 4. Every docs link in every llms file reaches a page of this build.
const isMovedHtml = (rel) =>
  /http-equiv="refresh"/i.test(
    fs.readFileSync(path.join(buildDir, rel), "utf8").slice(0, 4000)
  );
function checkLink(file, url) {
  const p = decodeURIComponent(url.slice(DOCS_URL.length).split(/[?#]/)[0]);
  if (p === "" || /^\d+\.\d+\.\d+\//.test(p)) return;
  if (p.endsWith(".md")) {
    if (stubs.has(p))
      problems.push(
        `${file}: ${url} is a moved page's stub; link the page it moved to`
      );
    else if (!pages.has(p))
      problems.push(`${file}: ${url} has no Markdown copy in the build`);
    return;
  }
  const bare = p.replace(/\/$/, "");
  const candidates = [`${bare}/index.html`, `${bare}.html`, bare];
  const hit = candidates.find(
    (rel) => exists(rel) && fs.statSync(path.join(buildDir, rel)).isFile()
  );
  if (!hit) problems.push(`${file}: ${url} is not a page or file of the build`);
  else if (hit.endsWith(".html") && isMovedHtml(hit)) {
    problems.push(`${file}: ${url} redirects; link the page it moved to`);
  }
}
let linksChecked = 0;
for (const rel of present) {
  const seen = new Set();
  // Markdown comment lines (`[//]: # "..."`) are copied in from the page
  // source but are not rendered links, so they are not checked.
  const text = read(rel)
    .split("\n")
    .filter((line) => !line.startsWith("[//]: #"))
    .join("\n");
  for (const m of text.matchAll(
    /https:\/\/keploy\.io\/docs\/[^\s)<>"'`\]]*/g
  )) {
    const url = m[0].replace(/[.,;:]+$/, "");
    if (seen.has(url)) continue;
    seen.add(url);
    linksChecked++;
    checkLink(rel, url);
  }
}

if (problems.length) {
  console.error(
    `verify-llms-txt: ${problems.length} problem(s) in ${buildDir}:`
  );
  for (const p of problems.slice(0, 200)) console.error(`  - ${p}`);
  if (problems.length > 200)
    console.error(`  … and ${problems.length - 200} more`);
  console.error(
    "Fix the page, its sidebar entry, src/redirects.js or content/llms-*.txt, then rebuild."
  );
  process.exit(1);
}
console.log(
  `verify-llms-txt: ok, ${present.length} llms files, ${pages.size} pages all linked from llms.txt, ${linksChecked} docs links resolve`
);
