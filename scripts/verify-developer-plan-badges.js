// Verifies that Traffic Replay plans/overview pages and the remaining
// developer pages reflect full IntegrationTesting plan entitlements
// (Free/Playground, Pro, Scale, Enterprise), state the Free plan monthly
// allowance (10,000 tests run plus mocks used), do not claim an Enterprise-only
// plan prerequisite, and when a Docusaurus build directory is supplied, verify
// the rendered HTML as well.
//
// Usage: node scripts/verify-developer-plan-badges.js [build dir]
const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.resolve(__dirname, "..");
const DEV_DIR = path.join(
  REPO_ROOT,
  "versioned_docs",
  "version-4.0.0",
  "developer"
);
const TR_PLANS_FILE = path.join(
  REPO_ROOT,
  "versioned_docs",
  "version-4.0.0",
  "traffic-replay",
  "plans.md"
);
const TR_OVERVIEW_FILE = path.join(
  REPO_ROOT,
  "versioned_docs",
  "version-4.0.0",
  "traffic-replay",
  "overview.md"
);
// The older Kubernetes setup pages (keploy-cloud/kubernetes.md and
// kubernetes-local-setup.md) now redirect to the Traffic Replay quickstart,
// so there is no page left here to check.
const K8S_SETUP_FILES = [];

const WANT_BADGE =
  '<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />';
const WANT_CHIPS = ["Playground", "Pro", "Scale", "Enterprise"];
const FORBID_TEXT = /Keploy account on the Enterprise plan/i;

const errors = [];

// Only the schema coverage page is left in developer/: the rest of the old
// developer guide redirects to Traffic Replay (see src/redirects.js).
const EXPECTED_DEV_PAGES = 1;
let devFiles = [];
if (!fs.existsSync(DEV_DIR)) {
  errors.push(
    `${path.relative(
      REPO_ROOT,
      DEV_DIR
    )}: directory missing (expected ${EXPECTED_DEV_PAGES} developer pages)`
  );
} else {
  devFiles = fs
    .readdirSync(DEV_DIR)
    .filter((f) => f.endsWith(".md") || f.endsWith(".mdx"))
    .sort()
    .map((f) => path.join(DEV_DIR, f));
  if (devFiles.length !== EXPECTED_DEV_PAGES) {
    errors.push(
      `${path.relative(REPO_ROOT, DEV_DIR)}: found ${
        devFiles.length
      } developer pages, expected ${EXPECTED_DEV_PAGES}`
    );
  }
}

const allChecked = [...devFiles, ...K8S_SETUP_FILES];

for (const file of allChecked) {
  const rel = path.relative(REPO_ROOT, file);
  const src = fs.readFileSync(file, "utf8");
  if (!src.includes(WANT_BADGE)) {
    const match = src.match(/<ProductTier\b[^>]*>/);
    errors.push(
      `${rel}: expected ${WANT_BADGE}, found ${match ? match[0] : "(none)"}`
    );
  }
  if (FORBID_TEXT.test(src)) {
    errors.push(`${rel}: must not claim an Enterprise-only plan prerequisite`);
  }
}

{
  const plansRel = path.relative(REPO_ROOT, TR_PLANS_FILE);
  const plansSrc = fs.readFileSync(TR_PLANS_FILE, "utf8");
  if (!/10,000 tests run plus mocks used/i.test(plansSrc)) {
    errors.push(
      `${plansRel}: missing Free plan monthly allowance (10,000 tests run plus mocks used)`
    );
  }
  if (FORBID_TEXT.test(plansSrc)) {
    errors.push(
      `${plansRel}: must not claim an Enterprise-only plan prerequisite`
    );
  }
  const overviewRel = path.relative(REPO_ROOT, TR_OVERVIEW_FILE);
  const overviewSrc = fs.readFileSync(TR_OVERVIEW_FILE, "utf8");
  if (!/every plan, including the free one/i.test(overviewSrc)) {
    errors.push(
      `${overviewRel}: missing statement that every plan, including the free one, includes Traffic Replay`
    );
  }
}

const buildDir = process.argv[2] ? path.resolve(process.argv[2]) : null;
if (buildDir) {
  for (const file of allChecked) {
    const rel = path.relative(REPO_ROOT, file);
    const idMatch = fs.readFileSync(file, "utf8").match(/^id:\s*(.+)$/m);
    const slug = idMatch
      ? idMatch[1].trim()
      : path.basename(file, path.extname(file));
    const section = path.basename(path.dirname(file));
    const htmlPath = path.join(buildDir, section, slug, "index.html");
    if (!fs.existsSync(htmlPath)) {
      errors.push(`${rel}: built HTML missing at ${htmlPath}`);
      continue;
    }
    const html = fs.readFileSync(htmlPath, "utf8");
    const chipBlockMatch = html.match(
      /<div class="product-tier-chips">([\s\S]*?)<\/div>/
    );
    if (!chipBlockMatch) {
      errors.push(`${rel}: built HTML missing .product-tier-chips block`);
      continue;
    }
    const chipBlock = chipBlockMatch[1];
    for (const chip of WANT_CHIPS) {
      if (!chipBlock.includes(`>${chip}</span>`)) {
        errors.push(`${rel}: built HTML missing plan chip "${chip}"`);
      }
    }
    if (FORBID_TEXT.test(html)) {
      errors.push(
        `${rel}: built HTML still claims an Enterprise-only plan prerequisite`
      );
    }
  }
  const plansHtmlPath = path.join(
    buildDir,
    "traffic-replay",
    "plans",
    "index.html"
  );
  if (!fs.existsSync(plansHtmlPath)) {
    errors.push(
      `traffic-replay/plans.md: built HTML missing at ${plansHtmlPath}`
    );
  } else {
    const plansHtml = fs.readFileSync(plansHtmlPath, "utf8");
    if (!/10,000 tests run plus mocks used/i.test(plansHtml)) {
      errors.push(
        `traffic-replay/plans.md: built HTML missing Free plan monthly allowance (10,000 tests run plus mocks used)`
      );
    }
    if (FORBID_TEXT.test(plansHtml)) {
      errors.push(
        `traffic-replay/plans.md: built HTML still claims an Enterprise-only plan prerequisite`
      );
    }
  }
  const overviewHtmlPath = path.join(
    buildDir,
    "traffic-replay",
    "overview",
    "index.html"
  );
  if (!fs.existsSync(overviewHtmlPath)) {
    errors.push(
      `traffic-replay/overview.md: built HTML missing at ${overviewHtmlPath}`
    );
  } else {
    const overviewHtml = fs.readFileSync(overviewHtmlPath, "utf8");
    if (!/every plan, including the free one/i.test(overviewHtml)) {
      errors.push(
        `traffic-replay/overview.md: built HTML missing statement that every plan, including the free one, includes Traffic Replay`
      );
    }
  }
}

if (errors.length > 0) {
  console.error("Developer plan badge verification failed:");
  for (const e of errors) {
    console.error(`  - ${e}`);
  }
  process.exit(1);
}

console.log(
  `OK: ${allChecked.length} Kubernetes badge pages + Traffic Replay plans/overview verified` +
    (buildDir ? ` (source + built HTML in ${buildDir})` : " (source)")
);
