// Fixture tests for scripts/llms-doc-paths.js. Each fixture is a docs
// source file with its front matter, the address of the Markdown copy the
// plugin writes for it, and its Docusaurus doc id. The copy addresses are
// also produced by the installed (patched) docusaurus-plugin-llms itself:
// each fixture is written to a temporary docs folder, read with the
// plugin's processMarkdownFile and named with its
// generateIndividualMarkdownFiles, so a plugin change that renames copies
// fails here before it fails the llms.txt check on a deploy.
//
// Run: node --test scripts/llms-doc-paths.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  isIndexIgnored,
  parseFrontMatter,
  isDraft,
  copyPath,
  docId,
} = require("./llms-doc-paths");

const fixtures = [
  // file, front matter lines, expected copy, expected doc id
  ["a/foo.md", ["slug: /foo"], "a/foo.md", "a/foo"],
  ["a/qux.md", ["slug: bar/baz"], "bar/baz.md", "a/qux"],
  ["a/01-intro.md", [], "a/01-intro.md", "a/intro"],
  ["01-guides/02-setup.md", [], "01-guides/02-setup.md", "guides/setup"],
  ["b/index.md", [], "b/index.md", "b/index"],
  ["c/README.md", [], "c/README.md", "c/README"],
  ["overview.mdx", ["id: overview", "slug: /"], "overview.md", "overview"],
  ["concepts/index.md", ["id: index"], "concepts/index.md", "concepts/index"],
  ["d/old-name.md", ["id: new-name"], "d/new-name.md", "d/new-name"],
  ["e/page.md", ['slug: "/e/renamed/"'], "e/renamed.md", "e/page"],
  ["f/7.0-notes.md", [], "f/7.0-notes.md", "f/7.0-notes"],
  ["g/page.md", ["unlisted: true"], "g/page.md", "g/page"],
];

const source = (lines) => `---\ntitle: T\n${lines.join("\n")}\n---\n\n# T\n`;

test("copyPath and docId match the expected values", () => {
  for (const [file, lines, copy, id] of fixtures) {
    const fm = parseFrontMatter(source(lines));
    assert.equal(copyPath(file, fm), copy, `copy of ${file}`);
    assert.equal(docId(file, fm), id, `doc id of ${file}`);
  }
});

test("draft is only the boolean true, as gray-matter parses it", () => {
  const draft = (line) => isDraft(parseFrontMatter(source([line])));
  assert.equal(draft("draft: true"), true);
  assert.equal(draft("draft: True"), true);
  assert.equal(draft("draft: TRUE # wip"), true);
  assert.equal(draft("draft: false"), false);
  assert.equal(draft('draft: "true"'), false);
  assert.equal(draft("draft: yes"), false);
  assert.equal(draft("unlisted: true"), false);
});

// The plugin's own answer for each fixture, when it is installed.
let plugin;
try {
  plugin = {
    ...require("docusaurus-plugin-llms/lib/processor"),
    ...require("docusaurus-plugin-llms/lib/generator"),
  };
} catch {
  plugin = null;
}

test(
  "the installed plugin names every copy as copyPath does",
  // In CI a missing plugin fails the test instead of skipping it, so a
  // plugin upgrade that moves lib/processor cannot switch it off unseen.
  {
    skip:
      plugin || process.env.CI
        ? false
        : "docusaurus-plugin-llms is not installed",
  },
  async () => {
    const siteDir = fs.mkdtempSync(path.join(os.tmpdir(), "llms-doc-paths-"));
    try {
      const docsDir = "versioned_docs/version-9.9.9";
      const siteUrl = "https://keploy.io/docs";
      const docs = [];
      for (const [file, lines] of fixtures) {
        const abs = path.join(siteDir, docsDir, file);
        fs.mkdirSync(path.dirname(abs), {recursive: true});
        fs.writeFileSync(abs, source(lines));
        const url = `${siteUrl}/${file.replace(/\.mdx?$/, "")}`;
        docs.push(
          await plugin.processMarkdownFile(
            abs,
            siteDir,
            siteUrl,
            docsDir,
            undefined,
            true,
            false,
            url
          )
        );
      }
      // `indexIgnoreFiles` is matched against this path (the source file
      // from the site folder), the one the llms.txt check gives
      // isIndexIgnored.
      fixtures.forEach(([file], i) => {
        assert.equal(docs[i].path, `${docsDir}/${file}`, `path of ${file}`);
      });
      const written = await plugin.generateIndividualMarkdownFiles(
        docs,
        path.join(siteDir, "build"),
        siteUrl,
        docsDir,
        [],
        false,
        {}
      );
      fixtures.forEach(([file, lines], i) => {
        assert.equal(
          written[i].path,
          `/${copyPath(file, parseFrontMatter(source(lines)))}`,
          `copy of ${file}`
        );
      });

      // A draft is not processed at all.
      const draft = path.join(siteDir, docsDir, "h/draft.md");
      fs.mkdirSync(path.dirname(draft), {recursive: true});
      fs.writeFileSync(draft, source(["draft: True # wip"]));
      assert.equal(
        await plugin.processMarkdownFile(draft, siteDir, siteUrl, docsDir),
        null
      );
    } finally {
      fs.rmSync(siteDir, {recursive: true, force: true});
    }
  }
);

test(
  "isIndexIgnored matches indexIgnoreFiles patterns as the plugin does",
  {
    skip:
      plugin || process.env.CI
        ? false
        : "docusaurus-plugin-llms is not installed",
  },
  () => {
    const patterns = ["**/concepts/reference/glossary/**"];
    const v = "versioned_docs/version-4.0.0";
    assert.equal(
      isIndexIgnored(`${v}/concepts/reference/glossary/mocks.md`, patterns),
      true
    );
    assert.equal(
      isIndexIgnored(`${v}/concepts/reference/glossary/a/b.mdx`, patterns),
      true
    );
    assert.equal(
      isIndexIgnored(`${v}/concepts/reference/index.md`, patterns),
      false
    );
    assert.equal(isIndexIgnored(`${v}/operation/test.md`, []), false);
    // matchBase: a pattern with no slash matches the file name anywhere.
    assert.equal(isIndexIgnored(`${v}/a/b/draft-notes.md`, ["draft-*"]), true);
  }
);
