// Verifies that Kubernetes developer-workflow pages carry the full plan badge
// ("Free, Teams, Scale, Enterprise") matching api-server's IntegrationTesting
// plan entitlements (Free, Teams, Scale, Enterprise), do not claim an
// Enterprise-only plan prerequisite on Kubernetes setup pages, and when a
// Docusaurus build directory is supplied, render all four plan chips in the
// built HTML. The chips carry the plans' public names (src/components/
// ProductTier.js): "Free" renders as Playground and "Teams" as Pro.
//
// Usage: node scripts/verify-developer-plan-badges.js [build dir]
const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.resolve(__dirname, "..");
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
const K8S_SETUP_FILES = [
  path.join(
    REPO_ROOT,
    "versioned_docs",
    "version-4.0.0",
    "keploy-cloud",
    "kubernetes.md"
  ),
  path.join(
    REPO_ROOT,
    "versioned_docs",
    "version-4.0.0",
    "keploy-cloud",
    "kubernetes-local-setup.md"
  ),
];

const WANT_BADGE =
  '<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />';
const WANT_CHIPS = ["Playground", "Pro", "Scale", "Enterprise"];
const FORBID_TEXT = /Keploy account on the Enterprise plan/i;

const errors = [];

const allChecked = [...K8S_SETUP_FILES];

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
  `OK: ${allChecked.length} Kubernetes developer/setup pages verified` +
    (buildDir ? ` (source + built HTML in ${buildDir})` : " (source)")
);
