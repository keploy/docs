// How a docs source file maps to (a) the address of the Markdown copy
// docusaurus-plugin-llms writes for it and (b) the doc id Docusaurus gives
// it, the id sidebars name it by. The two follow different rules, so each
// has its own function. scripts/verify-llms-txt.js uses both, and
// scripts/llms-doc-paths.test.js checks copyPath against the installed
// (patched) plugin, so a plugin change that renames copies fails a test.
//
// Every path here is relative to the docs version folder
// (versioned_docs/version-<v>/) and uses forward slashes.

// The front matter fields these rules read, parsed as gray-matter (the
// plugin's parser, js-yaml underneath) reads plain one-line scalars: a
// trailing " # comment" is dropped, quotes make a string, and an unquoted
// true/True/TRUE or false/False/FALSE is a boolean. Numbers and nulls are
// returned as such, so a non-string slug or id is ignored as the plugin
// ignores it.
function parseScalar(raw) {
  const value = raw.trim();
  const quoted = value.match(/^(["'])(.*?)\1(?:\s+#.*)?$/);
  if (quoted) return quoted[2];
  const plain = value.replace(/(^|\s)#.*$/, "").trim();
  if (/^(?:true|True|TRUE)$/.test(plain)) return true;
  if (/^(?:false|False|FALSE)$/.test(plain)) return false;
  if (/^(?:~|null|Null|NULL)?$/.test(plain)) return null;
  if (/^[-+]?\d+(?:\.\d+)?$/.test(plain)) return Number(plain);
  return plain;
}

function parseFrontMatter(text) {
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = {};
  for (const line of block ? block[1].split(/\r?\n/) : []) {
    const kv = line.match(/^(\w+):(?:\s+(.*))?$/);
    if (kv) out[kv[1]] = parseScalar(kv[2] || "");
  }
  return out;
}

// The plugin skips a page only when draft is the boolean true. Unlisted
// pages are still written and listed.
const isDraft = (fm) => fm.draft === true;

const isNonEmptyString = (v) => typeof v === "string" && v.trim().length > 0;

// The plugin's generateIndividualMarkdownFiles, with preserveDirectoryStructure
// false: start from the source path with the docs folder removed and .mdx
// renamed .md. A non-empty `slug` wins; otherwise a non-empty `id`. With a
// "/" (after trimming leading and trailing slashes) it replaces the whole
// path, otherwise only the file name. A slug that trims to nothing
// (`slug: /`) changes nothing, and `id` is then not consulted. Number
// prefixes, index and README file names are kept as they are.
function copyPath(rel, fm = {}) {
  let out = rel.replace(/^\/+/, "").replace(/\.mdx?$/, ".md");
  const override = isNonEmptyString(fm.slug)
    ? fm.slug
    : isNonEmptyString(fm.id)
    ? fm.id
    : "";
  const name = override.trim().replace(/^\/+|\/+$/g, "");
  if (name) {
    if (name.includes("/")) out = `${name}.md`;
    else {
      const parts = out.replace(/\.md$/, "").split("/");
      parts[parts.length - 1] = name;
      out = `${parts.join("/")}.md`;
    }
  }
  return out;
}

// Docusaurus's default number prefix parser (@docusaurus/plugin-content-docs
// lib/numberPrefix.js): "01-intro" is "intro", but "7.0-foo" and
// "2021-11-foo" keep their prefix.
function stripNumberPrefix(segment) {
  if (/^\d+[-_.]\d+/.test(segment)) return segment;
  const m = /^(?<n>\d+)\s*[-_.]+\s*(?<suffix>[^-_.\s].*)$/.exec(segment);
  return m ? m.groups.suffix : segment;
}

// Docusaurus's doc id: the folder path with number prefixes stripped, then
// `id` from front matter or the file name without its number prefix. index
// and README keep their name in the id (only their URL drops it), and slug
// never changes the id.
function docId(rel, fm = {}) {
  const parts = rel.replace(/^\/+/, "").split("/");
  const file = parts.pop().replace(/\.mdx?$/, "");
  const dir = parts.map(stripNumberPrefix).join("/");
  const base = isNonEmptyString(fm.id) ? fm.id.trim() : stripNumberPrefix(file);
  return dir ? `${dir}/${base}` : base;
}

// The plugin's `indexIgnoreFiles` option (Keploy's patch) leaves a page out
// of llms.txt and llms-full.txt; its Markdown copy is still written. The
// patch tests each pattern with minimatch (the plugin's own copy) and
// matchBase against the source path from the site folder
// (versioned_docs/version-<v>/...), so this does the same.
function pluginMinimatch() {
  const path = require("path");
  const pluginDir = path.dirname(
    require.resolve("docusaurus-plugin-llms/package.json")
  );
  const mod = require(require.resolve("minimatch", {paths: [pluginDir]}));
  return typeof mod === "function" ? mod : mod.minimatch;
}

function isIndexIgnored(siteRel, patterns, minimatch = pluginMinimatch()) {
  return (patterns || []).some((pattern) =>
    minimatch(siteRel, pattern, {matchBase: true})
  );
}

module.exports = {
  isIndexIgnored,
  pluginMinimatch,
  parseFrontMatter,
  isDraft,
  copyPath,
  docId,
  stripNumberPrefix,
};
