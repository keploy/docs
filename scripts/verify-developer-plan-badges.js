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
const DEV_DIR = path.join(
  REPO_ROOT,
  "versioned_docs",
  "version-4.0.0",
  "developer"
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

const devFiles = fs
  .readdirSync(DEV_DIR)
  .filter((f) => f.endsWith(".md") || f.endsWith(".mdx"))
  .sort()
  .map((f) => path.join(DEV_DIR, f));

if (devFiles.length === 0) {
  errors.push(`no markdown files found in ${DEV_DIR}`);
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

for (const allowanceFile of ["overview.md", "ci.md"]) {
  const full = path.join(DEV_DIR, allowanceFile);
  const rel = path.relative(REPO_ROOT, full);
  const src = fs.readFileSync(full, "utf8");
  if (!/10,000 tests run plus mocks used/i.test(src)) {
    errors.push(
      `${rel}: missing Free plan monthly allowance (10,000 tests run plus mocks used)`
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
