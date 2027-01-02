// Lighthouse CI config for .github/workflows/docs-performance.yml.
//
// The pages and every number come from budgets.json; this file only turns
// them into lhci options:
// - collect: the built site served at /docs/ by lhci's own static server
//   (gzip, as CloudFront serves it), Lighthouse's mobile run (simulated slow
//   4G, 4x CPU), budgets.json's runs per page, and the known analytics
//   scripts blocked (the docs cannot change their size, and the PR comment
//   states what they add).
// - assert: each page's ceilings (budgets.json max, plus lighthouse.everyPage)
//   at the level lighthouse.gate gives each metric (bytes and third-party
//   requests always error; timings, score, and total requests warn), and the
//   targets as warnings, each on the median of the runs
//   (lighthouse.aggregation can name another: "optimistic", the best run,
//   for a metric whose noise only ever makes it worse).
// - upload: the HTML reports to lhci's temporary public storage (public
//   links, kept 7 days). The docs are public, so the reports show nothing
//   that is not on keploy.io already; set upload.target to "filesystem" to
//   keep them in the run's artifact only.
//
// Env:
//   PERF_SITE_DIR       the folder served at /, holding docs/ -> the build
//                       (default .lhci-site)
//   PERF_BUILD_DIR      the Docusaurus build, to check each page exists
//                       (default build)
//   PERF_ALLOW_MISSING  1: leave out pages the build lacks instead of
//                       failing (for measuring an older build only)
"use strict";

const fs = require("fs");
const path = require("path");
const budgets = require("./budgets.json");

const KB = 1024;
const siteDir = process.env.PERF_SITE_DIR || ".lhci-site";
const buildDir = process.env.PERF_BUILD_DIR || "build";
const {baseUrl, lighthouse: L} = budgets;

const pageFile = (p) =>
  path.join(buildDir, p.slice(baseUrl.length), "index.html");
const missing = budgets.pages.filter((p) => !fs.existsSync(pageFile(p.path)));
if (missing.length && process.env.PERF_ALLOW_MISSING !== "1") {
  throw new Error(
    `budgets.json measures pages this build does not have: ${missing
      .map((p) => `${p.key} ${p.path}`)
      .join(", ")}. A page moved or was removed: point budgets.json at ` +
      "its new URL, or at another page of the same kind."
  );
}
const pages = budgets.pages.filter((p) => !missing.includes(p));
for (const p of missing) {
  process.stderr.write(`lighthouserc: leaving out ${p.key} (${p.path})\n`);
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const TIMINGS = {
  lcpMs: "largest-contentful-paint",
  fcpMs: "first-contentful-paint",
  tbtMs: "total-blocking-time",
  cls: "cumulative-layout-shift",
};
const RESOURCES = {
  scriptKB: "script",
  stylesheetKB: "stylesheet",
  fontKB: "font",
  imageKB: "image",
  totalKB: "total",
};

// A budgets.json limit set as lhci assertions, each on the median of the
// runs unless lighthouse.aggregation names another method for its metric.
// level(metric) is "error" or "warn".
function assertionsFor(limits, level) {
  const a = {};
  const median = (lvl, opts) => [lvl, {...opts, aggregationMethod: "median"}];
  const of = (metric, lvl, opts) => [
    lvl,
    {...opts, aggregationMethod: (L.aggregation || {})[metric] || "median"},
  ];
  if (limits.score != null) {
    a["categories:performance"] = of("score", level("score"), {
      minScore: limits.score,
    });
  }
  for (const [k, audit] of Object.entries(TIMINGS)) {
    if (limits[k] != null) {
      a[audit] = of(k, level(k), {maxNumericValue: limits[k]});
    }
  }
  for (const [k, type] of Object.entries(RESOURCES)) {
    if (limits[k] != null) {
      a[`resource-summary:${type}:size`] = median(level(k), {
        maxNumericValue: limits[k] * KB,
      });
    }
  }
  if (limits.requests != null) {
    a["resource-summary:total:count"] = median(level("requests"), {
      maxNumericValue: limits.requests,
    });
  }
  if (limits.thirdPartyRequests != null) {
    // The blocked analytics still count as requests (0 bytes): any other
    // third party a page starts loading goes over this.
    a["resource-summary:third-party:count"] = median(level("thirdParty"), {
      maxNumericValue: limits.thirdPartyRequests,
    });
  }
  return a;
}

const ceilingLevel = (metric) => L.gate[metric] || "error";
const urlPattern = (p) => `^https?://[^/]+${escape(p)}$`;

module.exports = {
  ci: {
    collect: {
      staticDistDir: siteDir,
      url: pages.map((p) => `http://localhost${p.path}`),
      numberOfRuns: L.runs,
      settings: {
        // Named, not left to Lighthouse's defaults, so a change of default
        // cannot move the numbers.
        formFactor: "mobile",
        throttlingMethod: "simulate",
        onlyCategories: ["performance"],
        // React hydration errors (scripts/check-asset-budgets.js).
        onlyAudits: ["errors-in-console"],
        blockedUrlPatterns: L.blockedUrlPatterns,
        disableFullPageScreenshot: true,
        // lhci adds --headless=new. No sandbox: Ubuntu 24.04's AppArmor
        // refuses Chrome's user namespace on CI runners, and this Chrome
        // only loads the local build.
        chromeFlags: "--no-sandbox --disable-dev-shm-usage",
      },
    },
    assert: {
      includePassedAssertions: true,
      assertMatrix: [
        {
          matchingUrlPattern: ".*",
          assertions: assertionsFor(L.targets, () => "warn"),
        },
        ...pages.map((p) => ({
          matchingUrlPattern: urlPattern(p.path),
          assertions: assertionsFor({...L.everyPage, ...p.max}, ceilingLevel),
        })),
      ],
    },
    upload: {
      target: "temporary-public-storage",
    },
  },
};
