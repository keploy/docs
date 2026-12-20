/*
 * Docs map (/docs/map/): the three product sidebars as one graph.
 *
 * At build time this walks the current version's product sidebars and turns
 * them into nodes and edges:
 *   - a hub per product (Traffic Replay, Universal Mocker, UI Testing)
 *   - a node per sidebar category, joined to its parent
 *   - a node per page, joined to the category it sits in
 *   - a faint edge for every link one page makes to another page in the map
 *     (read from the page's Markdown source), so the web shows how the docs
 *     actually refer to each other.
 * A page that sits in more than one sidebar is one node with an edge to each
 * place it appears. The graph is written as a JSON module and handed to the
 * map route, so only that route downloads it. The page content itself is
 * not copied: the map loads each page's own compiled MDX chunk on demand
 * (src/components/docsMap/DocContent.js), so what it shows is the page.
 */
const fs = require("fs");
const path = require("path");

const PRODUCTS = [
  {
    sidebar: "trafficReplay",
    slug: "traffic-replay",
    label: "Traffic Replay",
    overview: "traffic-replay/overview",
    blurb:
      "Record real traffic from a Kubernetes cluster or a locally running app and replay it as tests, with every dependency mocked from the same recording.",
  },
  {
    sidebar: "universalMocker",
    slug: "universal-mocker",
    label: "Universal Mocker",
    overview: "universal-mocker/overview",
    blurb:
      "Record the calls your tests or app make to databases and APIs once, then replay them with the dependencies switched off.",
  },
  {
    sidebar: "uiTesting",
    slug: "ui-testing",
    label: "UI Testing",
    overview: "running-keploy/ui-capture",
    blurb:
      "Capture real browser journeys with a small SDK and replay them as UI tests, locally or in CI.",
  },
];

function slugify(text) {
  return String(text)
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function htmlLabel(value) {
  // Locked sidebar items are HTML: an icon, the name and a "Soon" badge.
  const text = String(value)
    .replace(/<svg[\s\S]*?<\/svg>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.replace(/\s*Soon$/i, "").trim() || text;
}

function withSlash(p) {
  return p.endsWith("/") ? p : `${p}/`;
}

/** @param {import("@docusaurus/types").LoadContext} context */
module.exports = function docsMapPlugin(context, options) {
  const routePath = `${context.baseUrl}${options.path || "map"}/`;
  return {
    name: "docs-map",
    async allContentLoaded({allContent, actions}) {
      const docsContent =
        allContent["docusaurus-plugin-content-docs"] &&
        allContent["docusaurus-plugin-content-docs"].default;
      if (!docsContent) {
        return;
      }
      const version =
        docsContent.loadedVersions.find(
          (v) => v.versionName === options.version
        ) || docsContent.loadedVersions[0];

      const docsById = new Map(version.docs.map((d) => [d.id, d]));
      const siteDir = context.siteDir;
      const docsBySource = new Map(
        version.docs.map((d) => [
          path.resolve(siteDir, d.source.replace(/^@site\//, "")),
          d,
        ])
      );
      const docsByPermalink = new Map(
        version.docs.map((d) => [withSlash(d.permalink), d])
      );

      /** @type {Map<string, any>} */
      const nodes = new Map();
      /** @type {Array<[string, string, string]>} */
      const edges = [];
      const edgeKeys = new Set();
      const addEdge = (a, b, kind) => {
        if (a === b) return;
        const key = a < b ? `${a}|${b}` : `${b}|${a}`;
        if (edgeKeys.has(key)) return;
        edgeKeys.add(key);
        edges.push([a, b, kind]);
      };

      const docNode = (docId, label, product, parent, depth) => {
        const doc = docsById.get(docId);
        if (!doc) return null;
        const id = `d:${docId}`;
        const existing = nodes.get(id);
        if (existing) {
          // Shared page: one node, an edge to each place it appears.
          if (!existing.also.includes(product)) existing.also.push(product);
          addEdge(parent, id, "tree");
          return id;
        }
        nodes.set(id, {
          id,
          kind: "doc",
          label: label || doc.sidebar_label || doc.title,
          title: doc.title,
          description: doc.description || "",
          permalink: withSlash(doc.permalink),
          product,
          also: [],
          parent,
          depth,
          children: [],
        });
        addEdge(parent, id, "tree");
        return id;
      };

      const walk = (items, product, parentId, depth, trail) => {
        const out = [];
        items.forEach((item) => {
          if (item.type === "doc" || item.type === "ref") {
            const id = docNode(item.id, item.label, product, parentId, depth);
            if (id) out.push(id);
          } else if (item.type === "category") {
            const catTrail = [...trail, slugify(item.label)];
            const id = `c:${catTrail.join("/")}`;
            const linkDoc =
              item.link && item.link.type === "doc"
                ? docsById.get(item.link.id)
                : null;
            nodes.set(id, {
              id,
              kind: "cat",
              label: item.label,
              title: item.label,
              description: linkDoc ? linkDoc.description || "" : "",
              permalink: linkDoc ? withSlash(linkDoc.permalink) : null,
              product,
              also: [],
              parent: parentId,
              depth,
              children: [],
            });
            addEdge(parentId, id, "tree");
            nodes.get(id).children = walk(
              item.items,
              product,
              id,
              depth + 1,
              catTrail
            );
            out.push(id);
          } else if (item.type === "html") {
            const label = htmlLabel(item.value);
            const id = `s:${trail.join("/")}/${slugify(label)}`;
            nodes.set(id, {
              id,
              kind: "soon",
              label,
              title: label,
              description: "Coming soon.",
              permalink: null,
              product,
              also: [],
              parent: parentId,
              depth,
              children: [],
            });
            addEdge(parentId, id, "tree");
            out.push(id);
          } else if (item.type === "link") {
            // External links are left out: the map is the docs only.
          }
        });
        return out;
      };

      PRODUCTS.forEach((p, index) => {
        const sidebar = version.sidebars[p.sidebar];
        if (!sidebar) return;
        const overview = docsById.get(p.overview);
        const id = `p:${p.slug}`;
        nodes.set(id, {
          id,
          kind: "hub",
          label: p.label,
          title: p.label,
          description: p.blurb,
          permalink: overview ? withSlash(overview.permalink) : null,
          product: index,
          also: [],
          parent: null,
          depth: 0,
          children: [],
        });
        nodes.get(id).children = walk(sidebar, index, id, 1, [p.slug]);
      });

      // Links between pages, from each page's Markdown source.
      const linkRe =
        /\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)|href=["']([^"']+)["']/g;
      const resolveLink = (doc, sourceFile, raw) => {
        let href = raw.split("#")[0].split("?")[0];
        if (!href || /^[a-z]+:/i.test(href)) return null;
        if (/\.mdx?$/.test(href)) {
          const file = path.resolve(path.dirname(sourceFile), href);
          return docsBySource.get(file) || null;
        }
        if (href.startsWith("/")) {
          if (!href.startsWith(context.baseUrl)) {
            href = `${context.baseUrl.replace(/\/$/, "")}${href}`;
          }
          return docsByPermalink.get(withSlash(href)) || null;
        }
        // Relative URL: against the page's own URL.
        const base = withSlash(doc.permalink);
        const url = new URL(href, `https://x${base}`);
        return docsByPermalink.get(withSlash(url.pathname)) || null;
      };
      nodes.forEach((node) => {
        if (node.kind !== "doc") return;
        const doc = docsById.get(node.id.slice(2));
        const sourceFile = path.resolve(
          siteDir,
          doc.source.replace(/^@site\//, "")
        );
        let text;
        try {
          text = fs.readFileSync(sourceFile, "utf8");
        } catch (e) {
          return;
        }
        let m;
        while ((m = linkRe.exec(text))) {
          const target = resolveLink(doc, sourceFile, m[1] || m[2]);
          if (target && nodes.has(`d:${target.id}`)) {
            addEdge(node.id, `d:${target.id}`, "link");
          }
        }
      });

      const graph = {
        products: PRODUCTS.map((p) => ({
          slug: p.slug,
          label: p.label,
          id: `p:${p.slug}`,
        })),
        nodes: Array.from(nodes.values()),
        edges,
      };

      const dataPath = await actions.createData(
        "docs-map-graph.json",
        JSON.stringify(graph)
      );
      actions.addRoute({
        path: routePath,
        component: "@site/src/components/docsMap/DocsMapPage.js",
        exact: true,
        modules: {graph: dataPath},
      });
    },
  };
};
