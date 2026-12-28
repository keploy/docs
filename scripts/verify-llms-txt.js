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
//      moved to, a #heading the page does not have, or the current version
//      linked with its version in the URL (it is served without one);
//   5. a relative Markdown link (](/, ](./ or ](../) outside code fences:
//      the plugin patch makes every link absolute, and a relative one would
//      not resolve for a reader of the llms file.
//
// Usage: node scripts/verify-llms-txt.js <build dir>
const fs = require("fs");
const path = require("path");
const {
  parseFrontMatter,
  isDraft,
  copyPath,
  docId,
} = require("./llms-doc-paths");

const buildDir = process.argv[2] || "build";
const repoRoot = path.join(__dirname, "..");
const DOCS_URL = "https://keploy.io/docs/";
const MOVED_STUB = "# This page moved";

const problems = [];
const cache = new Map();
const read = (rel) => {
  if (!cache.has(rel)) {
    cache.set(rel, fs.readFileSync(path.join(buildDir, rel), "utf8"));
  }
  return cache.get(rel);
};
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
// (Docusaurus's rule, as sidebars name it) and the address of its .md copy
// (the plugin's rule; see scripts/llms-doc-paths.js). Partials (_*.md) and
// shared/ snippets are not pages, and drafts are not published. Unlisted
// pages are: the plugin writes and lists them too.
const docsDir = path.join(repoRoot, `versioned_docs/version-${version}`);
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
const copyOwners = new Map(); // lower-cased copy address -> source file
for (const abs of sourceFiles(docsDir)) {
  const rel = path.relative(docsDir, abs).split(path.sep).join("/");
  const fm = parseFrontMatter(fs.readFileSync(abs, "utf8"));
  if (isDraft(fm)) continue;
  const copy = copyPath(rel, fm);
  // The plugin renames the second of two copies with one address (-2), so
  // neither name can be relied on.
  const owner = copyOwners.get(copy.toLowerCase());
  if (owner) {
    problems.push(`${rel} and ${owner} both have their .md copy at ${copy}`);
  }
  copyOwners.set(copy.toLowerCase(), rel);
  docs.set(docId(rel, fm), copy);
}
if (docs.size === 0) problems.push(`no pages found in ${docsDir}`);

// Markdown copies in the build, split into real pages and moved-page stubs.
// A copy counts as a page when a docs source names it or the build has its
// HTML page, so a plain .md file from static/ is neither demanded nor
// accepted as a page.
function findMarkdown(dir, out = []) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) findMarkdown(abs, out);
    else if (entry.name.endsWith(".md")) out.push(abs);
  }
  return out;
}
const htmlFor = (p) =>
  [`${p}/index.html`, `${p}.html`].find((rel) =>
    isFile(rel.replace(/^\//, ""))
  );
const VERSIONED = /^\d+\.\d+\.\d+\//;
const sourceCopies = new Set(docs.values());
const pages = new Set();
// Pages of the versioned archives (1.0.0/, 2.0.0/): not the current docs, so
// not demanded in llms.txt, but a link to one is fine.
const archivePages = new Set();
const stubs = new Set();
for (const abs of findMarkdown(buildDir)) {
  const rel = path.relative(buildDir, abs).split(path.sep).join("/");
  const head = fs.readFileSync(abs, "utf8").slice(0, 200);
  if (head.startsWith(MOVED_STUB)) stubs.add(rel);
  else if (VERSIONED.test(rel)) {
    if (htmlFor(rel.slice(0, -3))) archivePages.add(rel);
  } else if (sourceCopies.has(rel) || htmlFor(rel.slice(0, -3))) {
    pages.add(rel);
  }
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
const isMovedHtml = (rel) =>
  /http-equiv="refresh"/i.test(read(rel).slice(0, 4000));
// The #fragments a page answers to: element ids (headings) and old-style
// <a name> anchors, but not any name= (a <meta name> is no anchor). Read
// once per page.
const anchorCache = new Map();
const hasAnchor = (rel, id) => {
  if (!anchorCache.has(rel)) {
    const html = read(rel);
    const ids = new Set();
    for (const m of html.matchAll(/\sid="([^"]*)"/g)) ids.add(m[1]);
    for (const m of html.matchAll(/<a\s[^>]*?\bname="([^"]*)"/gi))
      ids.add(m[1]);
    anchorCache.set(rel, ids);
  }
  return anchorCache.get(rel).has(id);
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
  // The current version is served without a version in the URL:
  // /docs/<page>/ is the page, /docs/<current version>/<page>/ is a 404.
  if (p.startsWith(`${version}/`)) {
    problems.push(
      `${file}: ${url} names the current version ${version}, which is served without it; link ${DOCS_URL}${p.slice(version.length + 1)}`
    );
    return;
  }
  // Older versions (/docs/1.0.0/...) go through the same lookup: their
  // pages are in the build.
  let page; // the HTML page whose #headings the fragment must match
  if (p.endsWith(".md")) {
    if (stubs.has(p)) {
      problems.push(
        `${file}: ${url} is a moved page's stub; link the page it moved to`
      );
      return;
    }
    if (!pages.has(p) && !archivePages.has(p)) {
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

// 5. No relative Markdown links outside code fences. The plugin patch turns
//    every relative link in a page into a full keploy.io/docs URL; if an
//    upgrade breaks that, the links would be dead for anyone reading the
//    file, and the check above (full URLs only) would not see them.
let relativeLinks = 0;
for (const rel of present) {
  let fence = null; // the opening ``` or ~~~ while inside a code fence
  read(rel)
    .split("\n")
    .forEach((line, i) => {
      const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
      if (fence) {
        if (marker && marker[0] === fence[0] && marker.length >= fence.length) {
          fence = null;
        }
        return;
      }
      if (marker) {
        fence = marker;
        return;
      }
      for (const m of line.matchAll(/\]\((\.{0,2}\/[^)\s]*)/g)) {
        relativeLinks++;
        if (relativeLinks > 50) continue;
        problems.push(
          `${rel}:${i + 1}: relative link (${m[1]}); llms files need full ${DOCS_URL} URLs, so check the docusaurus-plugin-llms patch still makes links absolute`
        );
      }
    });
}
if (relativeLinks > 50) {
  problems.push(`… and ${relativeLinks - 50} more relative links`);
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
    `all linked, ${linksChecked} docs links resolve, no relative links`
);
