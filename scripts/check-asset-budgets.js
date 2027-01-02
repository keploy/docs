#!/usr/bin/env node
// Docs performance guard: the bundle, image and Lighthouse budgets of
// budgets.json, checked by .github/workflows/docs-performance.yml.
//
// Byte sizes, image attributes and hydration errors are deterministic for a
// build, so they fail at once. Lighthouse's timings (score, FCP, LCP, TBT)
// move from run to run and from one CI machine to the next, so their ceilings
// and comparisons with main only warn (budgets.json lighthouse.gate).
//
// Usage:
//   node scripts/check-asset-budgets.js stats <build dir>   > stats.json
//     Facts of a build: every JS and CSS file (raw and gzip -6 bytes, as
//     CloudFront serves them), the JS every page's HTML loads first, and
//     every raster <img> without width and height or hot-linked from another
//     host.
//   node scripts/check-asset-budgets.js lhr <.lighthouseci dir>   > lighthouse.json
//     Per-URL medians of a Lighthouse CI collection (each metric the median
//     of its runs, as lhci's aggregationMethod "median"), the first-party
//     scripts each page loaded, and its React hydration errors.
//   node scripts/check-asset-budgets.js images <base ref> [<head ref>]   > images.json
//     Image files the diff adds or changes, with their size and dimensions.
//   node scripts/check-asset-budgets.js report --budgets budgets.json
//       --stats stats.json --lighthouse lighthouse.json
//       [--base-stats F --base-lighthouse F --base-label TEXT]
//       [--images images.json] [--assertions assertion-results.json]
//       [--links links.json] [--override] [--md out.md] [--json out.json]
//     Checks the budgets, writes the PR comment (Markdown) and exits 1 when
//     an error-level gate fails. --override (the perf-regression-accepted
//     label) turns failed comparisons with main into warnings; budgets.json's
//     ceilings still fail.
//   node scripts/check-asset-budgets.js calibrate <lighthouse.json>...
//     From several main runs' lighthouse.json (perf-baseline artifacts),
//     the score floor and TBT ceiling each page could take as an error.
"use strict";

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const {execFileSync} = require("child_process");

const KB = 1024;
const RASTER_RE = /\.(png|jpe?g|webp|avif|gif)$/i;
const HASHED_RE = /^(.*)\.[0-9a-f]{8}\.(js|css)$/;
const MARKER = "<!-- docs-performance -->";
// React 18's production hydration errors (#418 the HTML did not match, #423
// the root was rendered again on the client, #425 text did not match), and
// their development-build wording.
const HYDRATION_RE =
  /Minified React error #(418|419|421|422|423|425)\b|Hydration failed|error while hydrating|did not match\. Server/i;

function die(msg) {
  console.error(`check-asset-budgets: ${msg}`);
  process.exit(2);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    return die(`cannot read ${file}: ${e.message}`);
  }
}

function median(values) {
  const v = values.filter((x) => typeof x === "number" && !Number.isNaN(x));
  if (!v.length) return null;
  v.sort((a, b) => a - b);
  const mid = Math.floor((v.length - 1) / 2);
  return v.length % 2 ? v[mid] : (v[mid] + v[mid + 1]) / 2;
}

function walk(dir, filter, out = []) {
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, filter, out);
    else if (filter(p)) out.push(p);
  }
  return out;
}

const chunkName = (file) => {
  const b = path.basename(file.split(/[?#]/)[0]);
  const m = b.match(HASHED_RE);
  return m ? m[1] : b;
};

// ---------------------------------------------------------------- stats

function parseAttrs(tag) {
  const attrs = {};
  const re =
    /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  const body = tag.replace(/^<\w+/, "").replace(/\/?>$/, "");
  let m;
  while ((m = re.exec(body))) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return attrs;
}

function stats(buildDir, baseUrl) {
  if (!fs.existsSync(path.join(buildDir, "index.html"))) {
    die(`${buildDir} holds no index.html: build the site first`);
  }
  const fileCache = new Map();
  const fileInfo = (rel) => {
    if (fileCache.has(rel)) return fileCache.get(rel);
    let info = null;
    try {
      const buf = fs.readFileSync(path.join(buildDir, rel));
      info = {raw: buf.length, gz: zlib.gzipSync(buf, {level: 6}).length};
    } catch (e) {
      info = null;
    }
    fileCache.set(rel, info);
    return info;
  };
  const sum = (list, k) => list.reduce((a, f) => a + ((f && f[k]) || 0), 0);

  // Every JS and CSS file of the build.
  const assets = (sub, ext) => {
    const dir = path.join(buildDir, "assets", sub);
    if (!fs.existsSync(dir)) return [];
    return walk(dir, (p) => p.endsWith(ext)).map((abs) => {
      const rel = path.relative(buildDir, abs);
      return {name: chunkName(rel), file: rel, ...fileInfo(rel)};
    });
  };
  const js = assets("js", ".js");
  const css = assets("css", ".css");
  const largest = [...js].sort((a, b) => b.gz - a.gz).slice(0, 10);

  // Every page of the build: the JS and CSS its HTML loads, and its images.
  const archivedRe = new RegExp(
    `^${baseUrl.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    )}(\\d+\\.\\d+\\.\\d+|next)/`
  );
  const toLocal = (url) => {
    if (!url || /^(data:|blob:|#)/.test(url)) return null;
    if (/^(https?:)?\/\//i.test(url)) return {external: true, url};
    const clean = url.split(/[?#]/)[0];
    if (!clean.startsWith(baseUrl)) return null;
    let rel = clean.slice(baseUrl.length);
    try {
      rel = decodeURI(rel);
    } catch (e) {
      // keep it as written
    }
    return {external: false, rel};
  };
  const entryPages = new Map(); // script or stylesheet file -> current pages
  const unsized = {}; // src -> first page
  const hotlinked = {}; // src -> first page
  let total = 0;
  let current = 0;
  const htmlFiles = walk(
    buildDir,
    (p) =>
      p.endsWith(".html") &&
      !p.startsWith(path.join(buildDir, "assets") + path.sep)
  );
  for (const abs of htmlFiles) {
    const rel = path.relative(buildDir, abs).split(path.sep).join("/");
    const url =
      baseUrl +
      (rel === "index.html"
        ? ""
        : rel.endsWith("/index.html")
        ? rel.slice(0, -"index.html".length)
        : rel);
    const html = fs.readFileSync(abs, "utf8");
    // A client redirect page (plugin-client-redirects) loads nothing.
    if (/<meta http-equiv="refresh"/i.test(html) && html.length < 4096) {
      continue;
    }
    total++;
    const isCurrent = !archivedRe.test(url);
    if (isCurrent) current++;
    const loads = new Set();
    for (const tag of html.match(/<script\b[^>]*>/gi) || []) {
      const l = toLocal(parseAttrs(tag).src);
      if (l && !l.external) loads.add(l.rel);
    }
    for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
      const a = parseAttrs(tag);
      const rels = (a.rel || "").toLowerCase().split(/\s+/);
      const l = toLocal(a.href);
      if (!l || l.external) continue;
      if (
        rels.includes("stylesheet") ||
        rels.includes("modulepreload") ||
        (rels.includes("preload") && a.as === "script")
      ) {
        loads.add(l.rel);
      }
    }
    if (isCurrent) {
      for (const f of loads) entryPages.set(f, (entryPages.get(f) || 0) + 1);
    }
    for (const tag of html.match(/<img\b[^>]*>/gi) || []) {
      const a = parseAttrs(tag);
      const src = a.src || "";
      if (!src || src.startsWith("data:")) continue;
      const srcPath = src.split(/[?#]/)[0];
      const l = toLocal(src);
      const external = Boolean(l && l.external);
      // A hot-linked image with no file extension (a CDN URL) counts as
      // raster unless it is SVG: its bytes are outside the build.
      const raster =
        RASTER_RE.test(srcPath) || (external && !/\.svg$/i.test(srcPath));
      if (!raster) continue;
      const num = /^\d+(\.\d+)?$/;
      if (!(num.test(a.width || "") && num.test(a.height || ""))) {
        if (!(src in unsized)) unsized[src] = url;
      }
      if (external && !(src in hotlinked)) hotlinked[src] = url;
    }
  }

  // What nearly every current page's HTML loads (>= 90% of them): the cost
  // every reader pays before any page's own code.
  const entry = [...entryPages.entries()]
    .filter(([, n]) => n >= 0.9 * current)
    .map(([f, n]) => ({name: chunkName(f), file: f, pages: n, ...fileInfo(f)}))
    .sort((a, b) => b.gz - a.gz);
  const entryJs = entry.filter((f) => f.file.endsWith(".js"));
  const entryCss = entry.filter((f) => f.file.endsWith(".css"));

  return {
    tool: "check-asset-budgets stats v2",
    baseUrl,
    pages: {total, current},
    js: {
      files: js.length,
      raw: sum(js, "raw"),
      gz: sum(js, "gz"),
      largest: largest.map(({name, file, raw, gz}) => ({name, file, raw, gz})),
    },
    css: {files: css.length, raw: sum(css, "raw"), gz: sum(css, "gz")},
    siteWideJs: {
      gz: sum(entryJs, "gz"),
      raw: sum(entryJs, "raw"),
      files: entryJs,
    },
    siteWideCss: {
      gz: sum(entryCss, "gz"),
      raw: sum(entryCss, "raw"),
      files: entryCss,
    },
    images: {
      unsizedCount: Object.keys(unsized).length,
      hotlinkedCount: Object.keys(hotlinked).length,
      unsized,
      hotlinked,
    },
  };
}

// ---------------------------------------------------------------- lhr

function lhrSummary(dir) {
  const files = fs
    .readdirSync(dir)
    .filter((f) => /^lhr-.*\.json$/.test(f))
    .map((f) => path.join(dir, f));
  if (!files.length) die(`no lhr-*.json in ${dir}`);
  const groups = new Map();
  let meta = null;
  for (const f of files) {
    const lhr = readJson(f);
    const key = new URL(lhr.finalDisplayedUrl || lhr.requestedUrl).pathname;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(lhr);
    meta = meta || {
      lighthouse: lhr.lighthouseVersion,
      userAgent: lhr.environment && lhr.environment.hostUserAgent,
      formFactor: lhr.configSettings && lhr.configSettings.formFactor,
      throttling: lhr.configSettings && lhr.configSettings.throttlingMethod,
    };
  }
  const num = (lhr, id) => {
    const a = lhr.audits[id];
    return a && typeof a.numericValue === "number" ? a.numericValue : null;
  };
  const resource = (lhr, type, key) => {
    const a = lhr.audits["resource-summary"];
    const items = (a && a.details && a.details.items) || [];
    const item = items.find((i) => i.resourceType === type);
    return item ? item[key] : null;
  };
  // First-party scripts the page loaded (not prefetched), by chunk name.
  const scripts = (lhr) => {
    const out = {};
    const a = lhr.audits["network-requests"];
    const origin = new URL(lhr.finalDisplayedUrl || lhr.requestedUrl).origin;
    for (const r of (a && a.details && a.details.items) || []) {
      if (r.resourceType !== "Script" || r.statusCode !== 200) continue;
      let u;
      try {
        u = new URL(r.url);
      } catch (e) {
        continue;
      }
      if (u.origin !== origin) continue;
      const name = chunkName(u.pathname);
      out[name] = (out[name] || 0) + (r.transferSize || 0);
    }
    return out;
  };
  const out = {};
  const benchmarks = [];
  for (const [url, lhrs] of groups) {
    const ok = lhrs.filter((l) => !l.runtimeError);
    const m = (fn) => median(ok.map(fn));
    const page = {
      runs: lhrs.length,
      runtimeErrors: lhrs
        .filter((l) => l.runtimeError)
        .map((l) => l.runtimeError.code),
      score: m(
        (l) => l.categories.performance && l.categories.performance.score
      ),
      fcpMs: m((l) => num(l, "first-contentful-paint")),
      lcpMs: m((l) => num(l, "largest-contentful-paint")),
      tbtMs: m((l) => num(l, "total-blocking-time")),
      cls: m((l) => num(l, "cumulative-layout-shift")),
      siMs: m((l) => num(l, "speed-index")),
      bootupMs: m((l) => num(l, "bootup-time")),
      domElements: m((l) => num(l, "dom-size-insight") ?? num(l, "dom-size")),
      bytes: {},
      requests: {},
      scripts: {},
      perRun: ok.map((l) => ({
        score: l.categories.performance && l.categories.performance.score,
        lcpMs: num(l, "largest-contentful-paint"),
        tbtMs: num(l, "total-blocking-time"),
        benchmarkIndex: l.environment && l.environment.benchmarkIndex,
      })),
    };
    for (const t of [
      "script",
      "stylesheet",
      "image",
      "font",
      "document",
      "other",
      "total",
      "third-party",
    ]) {
      page.bytes[t] = m((l) => resource(l, t, "transferSize"));
      page.requests[t] = m((l) => resource(l, t, "requestCount"));
    }
    const perRunScripts = ok.map(scripts);
    const names = new Set(perRunScripts.flatMap((s) => Object.keys(s)));
    for (const n of names) {
      page.scripts[n] = median(perRunScripts.map((s) => s[n] || 0));
    }
    const hydration = new Set();
    let worst = 0;
    for (const l of ok) {
      const a = l.audits["errors-in-console"];
      const items = (a && a.details && a.details.items) || [];
      const hits = items.filter((i) => HYDRATION_RE.test(i.description || ""));
      worst = Math.max(worst, hits.length);
      for (const h of hits) hydration.add((h.description || "").slice(0, 160));
    }
    page.hydrationErrors = worst;
    page.hydrationSamples = [...hydration].slice(0, 3);
    for (const l of ok) {
      const b = l.environment && l.environment.benchmarkIndex;
      if (typeof b === "number") benchmarks.push(b);
    }
    out[url] = page;
  }
  return {
    tool: "check-asset-budgets lhr v2",
    ...meta,
    benchmarkIndex: median(benchmarks),
    pages: out,
  };
}

// ---------------------------------------------------------------- images

function imageSize(buf) {
  // PNG
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return {w: buf.readUInt32BE(16), h: buf.readUInt32BE(20)};
  }
  // GIF
  if (buf.length > 10 && buf.toString("ascii", 0, 3) === "GIF") {
    return {w: buf.readUInt16LE(6), h: buf.readUInt16LE(8)};
  }
  // WebP
  if (
    buf.length > 30 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    const kind = buf.toString("ascii", 12, 16);
    if (kind === "VP8X") {
      return {w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3)};
    }
    if (kind === "VP8L") {
      const b = buf.readUInt32LE(21);
      return {w: 1 + (b & 0x3fff), h: 1 + ((b >> 14) & 0x3fff)};
    }
    if (kind === "VP8 ") {
      return {
        w: buf.readUInt16LE(26) & 0x3fff,
        h: buf.readUInt16LE(28) & 0x3fff,
      };
    }
  }
  // JPEG: walk the markers to the first SOFn.
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length) {
      if (buf[i] !== 0xff) return null;
      // Skip 0xFF fill bytes preceding a marker.
      while (i < buf.length && buf[i] === 0xff) i++;
      if (i >= buf.length) return null;
      const marker = buf[i++];
      // Standalone markers without a length payload.
      if (
        marker === 0x00 ||
        marker === 0x01 ||
        (marker >= 0xd0 && marker <= 0xd8)
      ) {
        continue;
      }
      // EOI (0xD9) or SOS (0xDA, entropy-coded image data follows).
      if (marker === 0xd9 || marker === 0xda) return null;
      if (i + 2 > buf.length) return null;
      const len = buf.readUInt16BE(i);
      if (len < 2 || i + len > buf.length) return null;
      if (
        marker >= 0xc0 &&
        marker <= 0xcf &&
        ![0xc4, 0xc8, 0xcc].includes(marker)
      ) {
        if (len < 7) return null;
        return {w: buf.readUInt16BE(i + 5), h: buf.readUInt16BE(i + 3)};
      }
      i += len;
    }
    return null;
  }
  // AVIF / HEIF: the ispe box holds the image size.
  const ispe = buf.indexOf("ispe");
  if (
    ispe > 0 &&
    buf.toString("ascii", 4, 8) === "ftyp" &&
    ispe + 16 <= buf.length
  ) {
    return {w: buf.readUInt32BE(ispe + 8), h: buf.readUInt32BE(ispe + 12)};
  }
  return null;
}

function images(baseRef, headRef = "HEAD") {
  const names = execFileSync(
    "git",
    ["diff", "--name-only", "-z", "--diff-filter=AMR", baseRef, headRef],
    {encoding: "utf8", maxBuffer: 64 * 1024 * 1024}
  )
    .split("\0")
    .filter((f) => f && RASTER_RE.test(f));
  const files = names.map((f) => {
    const buf = execFileSync("git", ["show", `${headRef}:${f}`], {
      maxBuffer: 256 * 1024 * 1024,
    });
    const dim = imageSize(buf);
    return {
      file: f,
      bytes: buf.length,
      width: dim ? dim.w : null,
      height: dim ? dim.h : null,
    };
  });
  return {
    tool: "check-asset-budgets images v1",
    base: baseRef,
    head: headRef,
    files,
  };
}

// ---------------------------------------------------------------- report

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) die(`unexpected argument ${a}`);
    const k = a.slice(2);
    if (k === "override") o.override = true;
    else o[k] = argv[++i];
  }
  return o;
}

const kb = (b) => (b == null ? "-" : `${Math.round(b / KB)}`);
// One decimal: for limits a few KB wide.
const kb1 = (b) => (b == null ? "-" : `${(b / KB).toFixed(1)}`);
const ms = (v) =>
  v == null
    ? "-"
    : v >= 1000
    ? `${(v / 1000).toFixed(2)} s`
    : `${Math.round(v)} ms`;
const pts = (s) => (s == null ? "-" : `${Math.round(s * 100)}`);

function signed(d, fmt) {
  if (d == null || Number.isNaN(d)) return "";
  const r = fmt(Math.abs(d));
  if (r === "0" || r === "0 ms") return " (=)";
  return ` (${d > 0 ? "+" : "-"}${r})`;
}

function fmtAssert(what, v) {
  if (v == null) return "-";
  if (what.startsWith("categories")) return pts(v);
  if (/size$/.test(what)) return `${kb(v)} KB`;
  if (/count$/.test(what)) return `${v}`;
  if (what.startsWith("cumulative")) return Number(v).toFixed(3);
  return ms(v);
}

// The JS every measured doc page loaded: the chunks all of them share
// (runtime, main, the doc layout and the docs sidebar data...).
function docPageJs(budgets, lh) {
  const pages = budgets.pages
    .filter((p) => p.docPage !== false && lh && lh.pages[p.path])
    .map((p) => lh.pages[p.path].scripts || {});
  if (!pages.length) return null;
  const shared = Object.keys(pages[0]).filter((n) =>
    pages.every((s) => n in s)
  );
  return {
    bytes: shared.reduce((a, n) => a + median(pages.map((s) => s[n])), 0),
    chunks: shared,
    pages: pages.length,
  };
}

function report(o) {
  for (const k of ["budgets", "stats", "lighthouse"]) {
    if (!o[k]) die(`report needs --${k}`);
  }
  const opt = (k) => (o[k] && fs.existsSync(o[k]) ? readJson(o[k]) : null);
  const budgets = readJson(o.budgets);
  const st = readJson(o.stats);
  const lh = readJson(o.lighthouse);
  const baseSt = opt("base-stats");
  const baseLh = opt("base-lighthouse");
  const imgs = opt("images");
  const assertions = opt("assertions") || [];
  const links = opt("links") || {};
  const override = Boolean(o.override);

  const gates = []; // {area, page, what, value, base, limit, severity, kind}
  const add = (g) => gates.push(g);
  const ratchet = (sev) => (override || sev === "warn" ? "warn" : "error");
  // A comparison with main fails only when it grew by more than BOTH the
  // percentage and the absolute floor: small numbers do not fail on a few
  // bytes, big ones not on a fraction of a percent.
  const grew = (cur, base, rule) => {
    if (cur == null || base == null || !rule) return false;
    const floor = (rule.minKB != null ? rule.minKB * KB : rule.min) ?? 0;
    return cur - base > floor && cur > base * (1 + (rule.pct || 0) / 100);
  };
  const limitText = (rule, unit) =>
    `+${rule.pct}% and +${
      rule.minKB != null ? `${rule.minKB} KB` : `${rule.min}${unit}`
    }`;

  // ---- Lighthouse pages
  const L = budgets.lighthouse;
  const R = L.ratchet;
  const rows = [];
  const allowHydration = new Set(
    (budgets.hydration && budgets.hydration.allowOn) || []
  );
  for (const page of budgets.pages) {
    const cur = lh.pages[page.path];
    const base = baseLh && baseLh.pages[page.path];
    if (!cur) {
      add({
        area: "lighthouse",
        page: page.key,
        what: "no Lighthouse result for this page",
        severity: "error",
        kind: "ceiling",
      });
      continue;
    }
    if (cur.runtimeErrors.length) {
      add({
        area: "lighthouse",
        page: page.key,
        what: `Lighthouse runtime error ${cur.runtimeErrors.join(", ")}`,
        severity: "error",
        kind: "ceiling",
      });
    }
    rows.push({page, cur, base});
    // A failed hydration renders the whole page again on the client: TBT
    // +22-52% where measured on 2026-12-07.
    const allowed = allowHydration.has(page.path);
    if (cur.hydrationErrors > 0) {
      add({
        area: "hydration",
        page: page.key,
        what: `React hydration error (${(
          cur.hydrationSamples[0] || "see the report"
        ).slice(0, 120)})`,
        value: cur.hydrationErrors,
        limit: 0,
        severity: allowed ? "warn" : "error",
        kind: allowed ? "known" : "ceiling",
      });
    } else if (allowed) {
      add({
        area: "hydration",
        page: page.key,
        what: "hydrates cleanly now: remove it from budgets.json hydration.allowOn",
        severity: "warn",
        kind: "tighten",
      });
    }
    if (!base) continue;
    for (const t of Object.keys(R.bytes)) {
      if (grew(cur.bytes[t], base.bytes[t], R.bytes[t])) {
        add({
          area: "lighthouse",
          page: page.key,
          what: `${t} KB vs main`,
          value: `${kb(cur.bytes[t])} KB`,
          base: `${kb(base.bytes[t])} KB`,
          limit: limitText(R.bytes[t]),
          severity: ratchet(R.bytes[t].severity),
          kind: "ratchet",
        });
      }
    }
    if (
      cur.score != null &&
      base.score != null &&
      base.score - cur.score > R.score.points / 100
    ) {
      add({
        area: "lighthouse",
        page: page.key,
        what: "performance score vs main",
        value: pts(cur.score),
        base: pts(base.score),
        limit: `-${R.score.points} points`,
        severity: ratchet(R.score.severity),
        kind: "ratchet",
      });
    }
    for (const [k, label] of [
      ["lcpMs", "LCP"],
      ["tbtMs", "TBT"],
    ]) {
      if (grew(cur[k], base[k], R[k])) {
        add({
          area: "lighthouse",
          page: page.key,
          what: `${label} vs main`,
          value: ms(cur[k]),
          base: ms(base[k]),
          limit: limitText(R[k], " ms"),
          severity: ratchet(R[k].severity),
          kind: "ratchet",
        });
      }
    }
    if (grew(cur.domElements, base.domElements, R.domElements)) {
      add({
        area: "lighthouse",
        page: page.key,
        what: "DOM elements vs main",
        value: cur.domElements,
        base: base.domElements,
        limit: limitText(R.domElements, ""),
        severity: ratchet(R.domElements.severity),
        kind: "ratchet",
      });
    }
  }
  // lhci assert already gated each page's ceilings and the targets; its
  // results are listed so the comment has every gate in one place.
  const pageForUrl = (u) => {
    let p = u;
    try {
      p = new URL(u).pathname;
    } catch (e) {
      // keep it
    }
    return budgets.pages.find((x) => x.path === p) || null;
  };
  const pageKey = (u) => {
    const b = pageForUrl(u);
    if (b) return b.key;
    try {
      return new URL(u).pathname;
    } catch (e) {
      return u;
    }
  };
  // Distinguish warn-level ceiling breaches (e.g. everyPage.lcpMs or a
  // page's max.tbtMs / max.score) from aspirational target misses so
  // ceiling warnings stay visible under ### Warnings.
  const isCeilingAssertion = (a) => {
    if (a.level === "error") return true;
    const b = pageForUrl(a.url);
    if (!b) return false;
    const max = {...(L.everyPage || {}), ...(b.max || {})};
    const t = L.targets || {};
    const exp = a.expected;
    if (a.auditId === "largest-contentful-paint") {
      return max.lcpMs != null && exp === max.lcpMs && t.lcpMs !== exp;
    }
    if (a.auditId === "first-contentful-paint") {
      return max.fcpMs != null && exp === max.fcpMs && t.fcpMs !== exp;
    }
    if (a.auditId === "cumulative-layout-shift") {
      return max.cls != null && exp === max.cls && t.cls !== exp;
    }
    if (a.auditId === "total-blocking-time") {
      return max.tbtMs != null && exp === max.tbtMs && t.tbtMs !== exp;
    }
    if (a.auditId === "categories" && a.auditProperty === "performance") {
      return max.score != null && exp === max.score && t.score !== exp;
    }
    if (a.auditId === "resource-summary" && a.auditProperty === "total.count") {
      return max.requests != null && exp === max.requests && t.requests !== exp;
    }
    return false;
  };
  for (const a of assertions) {
    if (a.passed) continue;
    const what = a.auditProperty
      ? `${a.auditId}:${a.auditProperty}`
      : a.auditId;
    add({
      area: "lighthouse",
      page: pageKey(a.url),
      what,
      value: fmtAssert(what, a.actual),
      limit: `${a.operator} ${fmtAssert(what, a.expected)}`,
      severity: a.level === "error" ? "error" : "warn",
      kind: isCeilingAssertion(a) ? "ceiling" : "target",
    });
  }

  // ---- Bundle
  const B = budgets.bundle;
  const doc = docPageJs(budgets, lh);
  const baseDoc = docPageJs(budgets, baseLh);
  const bundleRows = [
    [
      "siteWideJsGz",
      "JS every page's HTML loads (gz)",
      st.siteWideJs.gz,
      baseSt && baseSt.siteWideJs.gz,
    ],
    [
      "docPageJs",
      `JS every doc page loads (transfer, the chunks the ${
        doc ? doc.pages : 0
      } measured doc pages share)`,
      doc && doc.bytes,
      baseDoc && baseDoc.bytes,
    ],
    [
      "largestChunkGz",
      `largest JS chunk (gz, ${st.js.largest[0] && st.js.largest[0].name}.js)`,
      st.js.largest[0] && st.js.largest[0].gz,
      baseSt && baseSt.js.largest[0] && baseSt.js.largest[0].gz,
    ],
    [
      "totalJsGz",
      `all JS of the build (gz, ${st.js.files} files, ${st.pages.total} pages)`,
      st.js.gz,
      baseSt && baseSt.js.gz,
    ],
    [
      "cssGz",
      "CSS every page loads (gz)",
      st.siteWideCss.gz,
      baseSt && baseSt.siteWideCss.gz,
    ],
  ];
  for (const [k, label, cur, base] of bundleRows) {
    if (cur == null) continue;
    const max = B.max[`${k}KB`];
    if (max != null && cur > max * KB) {
      add({
        area: "bundle",
        what: label,
        value: `${kb1(cur)} KB`,
        limit: `${max} KB`,
        severity: "error",
        kind: "ceiling",
      });
    }
    const target = B.targets[`${k}KB`];
    if (target != null && cur > target * KB) {
      add({
        area: "bundle",
        what: label,
        value: `${kb1(cur)} KB`,
        limit: `${target} KB`,
        severity: "warn",
        kind: "target",
      });
    }
    if (grew(cur, base, B.ratchet[k])) {
      add({
        area: "bundle",
        what: `${label} vs main`,
        value: `${kb1(cur)} KB`,
        base: `${kb1(base)} KB`,
        limit: limitText(B.ratchet[k]),
        severity: ratchet(B.ratchet[k].severity),
        kind: "ratchet",
      });
    }
  }

  // ---- Images
  const I = budgets.images;
  if (imgs) {
    for (const g of checkNewImageFiles(imgs.files || [], I)) add(g);
  }
  if (baseSt) {
    const allowed = new Set(I.hotlinkAllowedHosts || []);
    const host = (u) => {
      try {
        return new URL(u, "https://localhost").host;
      } catch (e) {
        return "";
      }
    };
    const fresh = (now, before) =>
      Object.keys(now).filter((s) => !(s in before) && !allowed.has(host(s)));
    const lists = [
      [
        fresh(st.images.unsized, baseSt.images.unsized),
        st.images.unsized,
        "raster image without width and height",
        "give it width and height",
      ],
      [
        fresh(st.images.hotlinked, baseSt.images.hotlinked),
        st.images.hotlinked,
        "image hot-linked from another host",
        "put it in static/ as WebP or AVIF",
      ],
    ];
    for (const [list, where, what, fix] of lists) {
      for (const s of list.slice(0, 15)) {
        add({
          area: "images",
          page: where[s],
          what: `${what}: ${s} (${fix})`,
          severity: ratchet(I.severity),
          kind: "ratchet",
        });
      }
      if (list.length > 15) {
        add({
          area: "images",
          what: `${list.length - 15} more: ${what}`,
          severity: ratchet(I.severity),
          kind: "ratchet",
        });
      }
    }
  }

  const errors = gates.filter((g) => g.severity === "error");
  const md = renderMarkdown({
    budgets,
    st,
    lh,
    baseSt,
    baseLh,
    rows,
    gates,
    errors,
    links,
    override,
    baseLabel: o["base-label"],
    bundleRows,
  });
  if (o.md) fs.writeFileSync(o.md, md);
  else process.stdout.write(md);
  if (o.json) {
    fs.writeFileSync(
      o.json,
      JSON.stringify({errors: errors.length, gates, docPageJs: doc}, null, 1)
    );
  }
  return errors.length ? 1 : 0;
}

function renderMarkdown(c) {
  const {budgets, lh, baseLh, rows, gates, errors, links, override} = c;
  const targetsMissed = gates.filter(
    (g) => g.severity === "warn" && g.kind === "target"
  );
  const warnings = gates.filter(
    (g) => g.severity === "warn" && g.kind !== "target"
  );
  const t = budgets.lighthouse.targets;
  const e = budgets.lighthouse.everyPage;
  const L = [];
  L.push(MARKER);
  L.push(
    `## Docs performance: ${
      errors.length
        ? `FAIL, ${errors.length} gate${errors.length > 1 ? "s" : ""}`
        : "pass"
    }`
  );
  L.push("");
  L.push(
    `Lighthouse ${
      lh.lighthouse || "?"
    }, mobile (simulated slow 4G, 4x CPU), median of ${
      budgets.lighthouse.runs
    } runs a page` +
      `${
        lh.benchmarkIndex
          ? ` (CPU benchmark ${Math.round(lh.benchmarkIndex)})`
          : ""
      }.` +
      ` Known analytics (${budgets.lighthouse.blockedLabel}) are blocked, so these are the docs' own bytes; on keploy.io they add about ${budgets.lighthouse.blockedCostKB} KB a page.` +
      ` Deltas are against ${
        c.baseLabel ||
        (baseLh
          ? "main"
          : "nothing: no baseline from main was found, so only the ceilings were checked")
      }.` +
      (override
        ? " **perf-regression-accepted** is set: regressions against main are warnings."
        : "")
  );
  L.push("");
  // lhci upload's links.json maps each collected URL (with the port of its
  // local server) to its public report.
  const reportLink = (page) => {
    const hit = Object.entries(links).find(([u]) => {
      try {
        return new URL(u).pathname === page.path;
      } catch (e) {
        return false;
      }
    });
    return hit ? `[${page.key}](${hit[1]})` : page.key;
  };
  L.push(
    "| page | score | LCP | TBT | CLS | JS KB | CSS KB | font KB | img KB | total KB | requests |"
  );
  L.push("|---|---|---|---|---|---|---|---|---|---|---|");
  for (const {page, cur, base} of rows) {
    const d = (k, fmt, sub) => {
      const a = sub ? cur[sub][k] : cur[k];
      const b = base ? (sub ? base[sub][k] : base[k]) : null;
      return `${fmt(a)}${b == null || a == null ? "" : signed(a - b, fmt)}`;
    };
    const n = (v) => (v == null ? "-" : `${v}`);
    L.push(
      `| ${reportLink(page)} | ${d("score", pts)} | ${d("lcpMs", ms)} | ${d(
        "tbtMs",
        ms
      )} | ${cur.cls == null ? "-" : cur.cls.toFixed(3)} | ${d(
        "script",
        kb,
        "bytes"
      )} | ${d("stylesheet", kb, "bytes")} | ${d("font", kb, "bytes")} | ${d(
        "image",
        kb,
        "bytes"
      )} | ${d("total", kb, "bytes")} | ${d("total", n, "requests")} |`
    );
  }
  L.push("");
  const gate = budgets.lighthouse.gate || {};
  const every = [
    ["fcpMs", `FCP <= ${ms(e.fcpMs)}`],
    ["lcpMs", `LCP <= ${ms(e.lcpMs)}`],
    ["cls", `CLS <= ${e.cls}`],
  ].filter(([k]) => e[k] != null);
  const must = every.filter(([k]) => gate[k] !== "warn").map(([, x]) => x);
  const should = every.filter(([k]) => gate[k] === "warn").map(([, x]) => x);
  L.push(
    `Every page must keep ${must.join(
      ", "
    )} and its own ceilings in budgets.json.` +
      ` Targets (warnings): ${[
        `score >= ${pts(t.score)}`,
        ...should,
        `TBT <= ${ms(t.tbtMs)}`,
        `JS <= ${t.scriptKB} KB`,
        `CSS <= ${t.stylesheetKB} KB`,
        `font <= ${t.fontKB} KB`,
        `images <= ${t.imageKB} KB`,
        `total <= ${t.totalKB} KB`,
        `<= ${t.requests} requests`,
      ].join(", ")}.`
  );
  L.push("");
  L.push("<details><summary>Bundle and images</summary>");
  L.push("");
  L.push("| | this build | main |");
  L.push("|---|---|---|");
  for (const [, label, cur, base] of c.bundleRows) {
    L.push(
      `| ${label} | ${cur == null ? "-" : `${kb(cur)} KB`} | ${
        base == null ? "-" : `${kb(base)} KB`
      } |`
    );
  }
  L.push("");
  L.push(
    `Raster images without width and height: ${c.st.images.unsizedCount}; hot-linked from other hosts: ${c.st.images.hotlinkedCount}` +
      `${
        c.baseSt
          ? ` (main: ${c.baseSt.images.unsizedCount} and ${c.baseSt.images.hotlinkedCount})`
          : ""
      }.`
  );
  L.push("");
  L.push("</details>");
  L.push("");
  const fmtGate = (g) =>
    `- ${g.page ? `**${g.page}** ` : ""}${g.what}${
      g.value != null ? `: ${g.value}` : ""
    }${g.base != null ? ` (main ${g.base})` : ""}${
      g.limit != null ? `, limit ${g.limit}` : ""
    }`;
  if (errors.length) {
    L.push(`### Failed (${errors.length})`, "");
    for (const g of errors) L.push(fmtGate(g));
    L.push("");
  }
  if (warnings.length) {
    L.push(`### Warnings (${warnings.length})`, "");
    for (const g of warnings) L.push(fmtGate(g));
    L.push("");
  }
  if (targetsMissed.length) {
    L.push(
      `<details><summary>Targets not met yet (${targetsMissed.length}, warnings)</summary>`,
      ""
    );
    for (const g of targetsMissed) L.push(fmtGate(g));
    L.push("", "</details>", "");
  }
  L.push(
    "Budgets, targets and how to change them: `budgets.json`. To ship a regression on purpose, a maintainer adds the `perf-regression-accepted` label and re-runs the job: comparisons with main then warn, the ceilings still fail." +
      " Reports: the page links above (lhci temporary public storage, kept 7 days; the docs are public) and the run's `lighthouse-reports` artifact."
  );
  let s = `${L.join("\n")}\n`;
  if (s.length > 60000)
    s = `${s.slice(0, 60000)}\n\n(cut: see the job summary)\n`;
  return s;
}

// ---------------------------------------------------------------- calibrate

function calibrate(files) {
  if (files.length < 3) die("calibrate needs at least 3 lighthouse.json files");
  const runs = files.map(readJson);
  const paths = new Set(runs.flatMap((r) => Object.keys(r.pages)));
  const out = {};
  for (const p of paths) {
    const got = runs.map((r) => r.pages[p]).filter(Boolean);
    const scores = got.map((g) => g.score).filter((x) => x != null);
    const tbts = got.map((g) => g.tbtMs).filter((x) => x != null);
    if (!scores.length) continue;
    out[p] = {
      runs: got.length,
      scoreMin: Math.min(...scores),
      scoreMax: Math.max(...scores),
      tbtMin: Math.round(Math.min(...tbts)),
      tbtMax: Math.round(Math.max(...tbts)),
      // Proposed error ceilings: just outside what these runs of main did.
      score: Math.max(
        0.05,
        Math.floor((Math.min(...scores) - 0.05) * 20 + 1e-9) / 20
      ),
      tbtMs: Math.ceil((Math.max(...tbts) * 1.25 + 50) / 50) * 50,
    };
  }
  return {
    tool: "check-asset-budgets calibrate v1",
    benchmarkIndex: runs.map((r) => r.benchmarkIndex),
    pages: out,
  };
}

function checkNewImageFiles(files, I) {
  const out = [];
  for (const f of files) {
    if (f.bytes > I.newFileMaxKB * KB) {
      out.push({
        area: "images",
        file: f.file,
        what: `new image ${f.file}`,
        value: `${kb(f.bytes)} KB`,
        limit: `${I.newFileMaxKB} KB`,
        severity: "error",
        kind: "ceiling",
      });
    }
    if (f.width == null || f.height == null) {
      out.push({
        area: "images",
        file: f.file,
        what: `cannot read dimensions of ${f.file} (skipped dimension check; verify <= ${I.newFileMaxWidth}x${I.newFileMaxHeight} px)`,
        value: `${kb(f.bytes)} KB`,
        severity: "warn",
        kind: "ceiling",
      });
    } else if (f.width > I.newFileMaxWidth || f.height > I.newFileMaxHeight) {
      out.push({
        area: "images",
        file: f.file,
        what: `new image ${f.file}`,
        value: `${f.width}x${f.height} px`,
        limit: `${I.newFileMaxWidth}x${I.newFileMaxHeight} px`,
        severity: "error",
        kind: "ceiling",
      });
    }
    if (/\.gif$/i.test(f.file)) {
      out.push({
        area: "images",
        file: f.file,
        what: `new GIF ${f.file}: use a <video> (MP4/WebM) or an animated WebP`,
        value: `${kb(f.bytes)} KB`,
        severity: "error",
        kind: "ceiling",
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------- main

if (require.main === module) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "stats") {
    if (!rest[0]) die("usage: stats <build dir> [--base-url /docs/]");
    const o = parseArgs(rest.slice(1));
    process.stdout.write(
      JSON.stringify(stats(rest[0], o["base-url"] || "/docs/"), null, 1)
    );
  } else if (cmd === "lhr") {
    if (!rest[0]) die("usage: lhr <.lighthouseci dir>");
    process.stdout.write(JSON.stringify(lhrSummary(rest[0]), null, 1));
  } else if (cmd === "images") {
    if (!rest[0]) die("usage: images <base ref> [<head ref>]");
    process.stdout.write(JSON.stringify(images(rest[0], rest[1]), null, 1));
  } else if (cmd === "check-images") {
    if (!rest[0]) {
      die(
        "usage: check-images <base ref> [<head ref>] [--budgets budgets.json]"
      );
    }
    const baseRef = rest[0];
    let headRef = "HEAD";
    let flagStart = 1;
    if (rest[1] && !rest[1].startsWith("--")) {
      headRef = rest[1];
      flagStart = 2;
    }
    const o = parseArgs(rest.slice(flagStart));
    const budgets = readJson(o.budgets || "budgets.json");
    const imgs = images(baseRef, headRef);
    const results = checkNewImageFiles(imgs.files, budgets.images);
    const warnings = results.filter((f) => f.severity === "warn");
    const failures = results.filter((f) => f.severity === "error");
    for (const w of warnings) {
      const loc = w.file ? ` file=${w.file}` : "";
      console.error(`::warning${loc}::${w.what}: ${w.value}`);
    }
    if (failures.length) {
      for (const f of failures) {
        const loc = f.file ? ` file=${f.file}` : "";
        console.error(
          `::error${loc}::${f.what}: ${f.value}${
            f.limit ? ` (limit ${f.limit})` : ""
          }`
        );
      }
      process.exit(1);
    }
    if (warnings.length) {
      console.log(
        `All ${imgs.files.length} new/changed raster image(s) passed size and GIF checks (${warnings.length} dimension check(s) skipped with warnings).`
      );
    } else {
      console.log(
        `All ${imgs.files.length} new/changed raster image(s) satisfy budgets.json (${budgets.images.newFileMaxKB} KB, ${budgets.images.newFileMaxWidth}x${budgets.images.newFileMaxHeight} px, no new GIFs).`
      );
    }
  } else if (cmd === "report") {
    process.exit(report(parseArgs(rest)));
  } else if (cmd === "calibrate") {
    process.stdout.write(JSON.stringify(calibrate(rest), null, 1));
  } else {
    die(
      "usage: check-asset-budgets.js stats|lhr|images|check-images|report|calibrate ... (see the header)"
    );
  }
}

module.exports = {
  imageSize,
  images,
  checkNewImageFiles,
  stats,
  lhrSummary,
  report,
  calibrate,
};
