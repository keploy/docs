// Fails when a doc uses GitHub's callout syntax ("> [!NOTE]", "> [!TIP]" and
// the rest). Docusaurus does not render it: the page shows "[!NOTE]" as plain
// text inside a quote. Use an admonition instead:
//
//   :::note
//   The text.
//   :::
//
// Only the current docs version is checked; archived versions are left as
// they were published.
//
// Usage: node scripts/verify-callouts.js
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "versioned_docs", "version-4.0.0");
const GITHUB_CALLOUT = /^\s*>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i;

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.mdx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

const errors = [];
for (const file of walk(ROOT, [])) {
  const lines = fs.readFileSync(file, "utf8").split("\n");
  let inFence = false;
  lines.forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    if (!inFence && GITHUB_CALLOUT.test(line)) {
      errors.push(
        `${path.relative(process.cwd(), file)}:${i + 1}: ${line.trim()}`
      );
    }
  });
}

if (errors.length) {
  console.error(
    "GitHub-style callouts don't render in Docusaurus. Use :::note, :::tip or :::warning instead:"
  );
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(
  "verify-callouts: ok, no GitHub-style callouts in the current docs"
);
