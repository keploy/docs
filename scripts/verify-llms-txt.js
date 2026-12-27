// Asserts the llms.txt files docusaurus-plugin-llms writes into the build are
// complete and in step with the docs this pull request ships. The plugin
// regenerates them on every build, so they cannot be committed stale; what a
// green build does not show is a build that silently writes them wrong:
//
//   1. a file missing or empty: llms.txt, llms-full.txt, or one of the
//      per-product pairs listed in content/llms-products.js;
//   2. the curated text (content/llms-root.txt, content/llms-full-root.txt)
//      or the usage notice dropped from a file it belongs in;
//   3. a docs page left out: every page of the current docs version, listed
//      from the Markdown sources (not from the plugin's output, so a page
//      the plugin skips is caught), must be linked from llms.txt, and every
//      page in a product's sidebar from that product's llms.txt;
//   4. a docs link in any llms file that does not reach a page of this
//      build: no file, a moved page's redirect stub instead of the page it
//      moved to, or a #heading the page does not have.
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
const isFile = (rel) => {
  try {
    return fs.statSync(path.join(buildDir, rel)).isFile();
  } catch {
    return false;
  }
};

// The current docs version, from the built home page (Docusaurus marks
// every docs page with docs-version-<version>).
const version = (isFile("index.html") ? read("index.html") : "").match(
  /docs-version-(\d+\.\d+\.\d+)/
)?.[1];
if (!version) {
  console.error(
    `verify-llms-txt: cannot tell the current docs version from ${buildDir}/index.html`
  );
  process.exit(1);
}
const products = require(path.join(repoRoot, "content/llms-products"));
if (!Array.isArray(products) || products.length === 0) {
  console.error("verify-llms-txt: content/llms-products.js lists no products");
  process.exit(1);
}

// 1. Every llms file exists and is not trivially small.
const llmsFiles = ["llms.txt", "llms-full.txt"];
for (const {dir} of products) {
  llmsFiles.push(`${dir}/llms.txt`, `${dir}/llms-full.txt`);
}
for (const rel of llmsFiles) {
  if (!isFile(rel)) problems.push(`${rel}: missing from the build`);
  else if (fs.statSync(path.join(buildDir, rel)).size < 500) {
    problems.push(`${rel}: under 500 bytes, so the plugin wrote no page list`);
  }
}
const present = llmsFiles.filter(isFile);

// 2. The curated text and the usage notice are in the files they feed.
const {MARKDOWN_NOTICE} = require(path.join(repoRoot, "content/usage-notice"));
const curated = {
  "llms.txt": "content/llms-root.txt",
  "llms-full.txt": "content/llms-full-root.txt",
};
for (const rel of present) {
  const built = read(rel);
  if (curated[rel]) {
    const text = fs
      .readFileSync(path.join(repoRoot, curated[rel]), "utf8")
      .trim();
    if (!built.includes(text)) {
      problems.push(`${rel}: does not contain ${curated[rel]} verbatim`);
    }
  }
  if (!built.includes(MARKDOWN_NOTICE.trim())) {
    problems.push(
      `${rel}: does not contain the usage notice (content/usage-notice.js)`
    );
  }
}

// The pages of the current version, from their Markdown sources: doc id
// (as sidebars name it) and the address of its .md copy. Partials (_*.md)
// and shared/ snippets are not pages; drafts and unlisted pages are not
// published.
const docsDir = path.join(repoRoot, `versioned_docs/version-${version}`);
function frontMatter(text) {
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = {};
  for (const line of block ? block[1].split(/\r?\n/) : []) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (kv) out[kv[1]] = kv[2].replace(/^["']|["']$/g, "").trim();
  }
  return out;
}
function sourceFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (entry.name.startsWith("_") || entry.name === "shared") continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(abs, out);
    else if (/\.mdx?$/.test(entry.name)) out.push(abs);
  }
  return out;
}
const docs = new Map(); // doc id -> address of its .md copy, relative to /docs/
for (const abs of sourceFiles(docsDir)) {
  const rel = path.relative(docsDir, abs).split(path.sep).join("/");
  const fm = frontMatter(fs.readFileSync(abs, "utf8"));
  if (fm.draft === "true" || fm.unlisted === "true") continue;
  const dir = path.posix.dirname(rel) === "." ? "" : path.posix.dirname(rel);
  const base = path.posix
    .basename(rel)
    .replace(/\.mdx?$/, "")
    .replace(/^\d+[-_.]/, "");
  const name = fm.id || base;
  const id = dir ? `${dir}/${name}` : name;
  let route;
  if (fm.slug) route = fm.slug.startsWith("/") ? fm.slug : `${dir}/${fm.slug}`;
  else route = /^(index|readme)$/i.test(name) && !fm.id ? dir : id;
  route = route.replace(/^\/+|\/+$/g, "");
  // The home page (slug /) has its copy under its id.
  docs.set(id, `${route || name}.md`);
}
if (docs.size === 0) problems.push(`no pages found in ${docsDir}`);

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

// The .md copies an llms file links to.
const linkedCopies = (rel) =>
  new Set(
    [
      ...read(rel).matchAll(
        /https?:\/\/(?:www\.)?keploy\.io\/docs\/([^)\s#?]+\.md)/g
      ),
    ].map((m) => m[1])
  );

// 3a. Every page, and every real .md copy in the build, is linked from
//     llms.txt.
if (isFile("llms.txt")) {
  const listed = linkedCopies("llms.txt");
  const expected = new Set([...docs.values(), ...pages]);
  for (const md of [...expected].sort()) {
    if (!listed.has(md)) {
      problems.push(`llms.txt: does not link the page ${DOCS_URL}${md}`);
    }
  }
}

// 3b. Every page in a product's sidebar is linked from that product's
//     llms.txt.
const sidebars = JSON.parse(
  fs.readFileSync(
    path.join(repoRoot, `versioned_sidebars/version-${version}-sidebars.json`),
    "utf8"
  )
);
function sidebarDocIds(items, out = new Set()) {
  for (const item of items || []) {
    if (typeof item === "string") out.add(item);
    else if (item && (item.type === "doc" || item.type === "ref")) {
      out.add(item.id);
    } else if (item && item.type === "category") {
      if (item.link && item.link.type === "doc") out.add(item.link.id);
      sidebarDocIds(item.items, out);
    }
  }
  return out;
}
for (const {dir, sidebar} of products) {
  const rel = `${dir}/llms.txt`;
  if (!isFile(rel)) continue;
  if (!Array.isArray(sidebars[sidebar])) {
    problems.push(`${rel}: no sidebar named ${sidebar} in version ${version}`);
    continue;
  }
  const listed = linkedCopies(rel);
  for (const id of sidebarDocIds(sidebars[sidebar])) {
    const md = docs.get(id);
    if (!md) problems.push(`${rel}: sidebar ${sidebar} names ${id}, no page`);
    else if (!listed.has(md)) {
      problems.push(`${rel}: does not link the page ${DOCS_URL}${md}`);
    }
  }
}

// 4. Every docs link in every llms file reaches a page of this build.
const htmlFor = (p) =>
  [`${p}/index.html`, `${p}.html`].find((rel) =>
    isFile(rel.replace(/^\//, ""))
  );
const isMovedHtml = (rel) =>
  /http-equiv="refresh"/i.test(read(rel).slice(0, 4000));
const hasAnchor = (rel, id) => {
  const html = read(rel);
  return html.includes(`id="${id}"`) || html.includes(`name="${id}"`);
};
function checkLink(file, url) {
  let p, fragment;
  try {
    const u = new URL(url);
    p = decodeURIComponent(u.pathname.replace(/^\/docs\/?/, ""));
    fragment = decodeURIComponent(u.hash.slice(1));
  } catch {
    problems.push(`${file}: ${url} is not a valid URL`);
    return;
  }
  if (/^\d+\.\d+\.\d+\//.test(p)) return;
  let page; // the HTML page whose #headings the fragment must match
  if (p.endsWith(".md")) {
    if (stubs.has(p)) {
      problems.push(
        `${file}: ${url} is a moved page's stub; link the page it moved to`
      );
      return;
    }
    if (!pages.has(p)) {
      problems.push(`${file}: ${url} has no Markdown copy in the build`);
      return;
    }
    page = htmlFor(p.slice(0, -3));
  } else {
    const bare = p.replace(/\/$/, "");
    page = htmlFor(bare);
    if (!page && !(bare && isFile(bare))) {
      problems.push(`${file}: ${url} is not a page or file of the build`);
      return;
    }
    if (page && isMovedHtml(page)) {
      problems.push(`${file}: ${url} redirects; link the page it moved to`);
      return;
    }
  }
  if (fragment && page && !hasAnchor(page, fragment)) {
    problems.push(`${file}: ${url} points at #${fragment}, not on that page`);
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
  // http, https, www and the bare /docs address all count.
  for (const m of text.matchAll(
    /https?:\/\/(?:www\.)?keploy\.io\/docs(?![\w-])[^\s)<>"'`\]]*/g
  )) {
    const url = m[0].replace(/[.,;:*]+$/, "");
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
    "Fix the page, its sidebar entry, src/redirects.js, content/llms-*.txt or content/llms-products.js, then rebuild."
  );
  process.exit(1);
}
console.log(
  `verify-llms-txt: ok, version ${version}, ${present.length} llms files ` +
    `(root + ${products.map((p) => p.dir).join(", ")}), ${docs.size} pages ` +
    `all linked, ${linksChecked} docs links resolve`
);
