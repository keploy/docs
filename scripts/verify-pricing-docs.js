// Verifies Keploy's plans, billing, and usage-limit documentation (source
// markdown and, when a Docusaurus build directory is supplied, built HTML)
// against canonical plan prices, seat rules, 6-dimension allowances, 6-dimension
// metered overage rates, spend caps, capture sampling, grandfathering, and
// clean link rules.
//
// Usage: node scripts/verify-pricing-docs.js [build dir]

const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.resolve(__dirname, "..");
const DOCS_V4 = path.join(REPO_ROOT, "versioned_docs", "version-4.0.0");

const errors = [];
let checksRun = 0;

function check(cond, msg) {
  checksRun += 1;
  if (!cond) {
    errors.push(msg);
  }
}

function readRel(relPath) {
  const full = path.join(REPO_ROOT, relPath);
  if (!fs.existsSync(full)) {
    errors.push(`Missing required file: ${relPath}`);
    return "";
  }
  return fs.readFileSync(full, "utf8");
}

function stripTagsAndScripts(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x27;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ");
}

const FORBIDDEN_PATTERNS = [
  { name: "legacy 30 suite generations / 30 test suites", re: /30\s+(?:test\s+)?suites?/i },
  { name: "legacy 100 suite runs / 100 test runs", re: /100\s+(?:suite|test)\s+runs/i },
  { name: "legacy 3 AI assertion fixes", re: /3\s+AI\s+assertion\s+fixes/i },
  { name: "legacy $19/$29 pricing", re: /\$(?:19|29)\s*\/\s*(?:user|seat)/i },
  { name: "legacy $24 included credit", re: /\$24\s+included\s+credit|\$(?:19|24)\s+of\s+included/i },
  { name: "misleading $0 spend cap unlimited wording", re: /\$0\s*(?:=|means|allows|is)\s*unlimited/i },
  { name: "unscoped spend cap claiming to block all metered overage", re: /blocks?\s+all\s+(?:metered\s+)?overage/i },
  { name: "stock overage rate missing /mo on UM tests", re: /\$1\.50\s*\/\s*100`?\s+(?:extra\s+)?tests(?!\/mo)\b/i },
  { name: "stock overage rate missing /mo on UI active flow cluster", re: /\$0\.05\s*\/\s*(?:extra\s+active\s+flow\s+)?cluster(?!\/mo)\b/i },
  { name: "UTM query parameter", re: /[?&]utm_[a-z_]+=/i },
];

const PLANS_BILLING_REQUIRED = [
  { desc: "Monthly billing only (no self-serve annual toggle)", re: /billed\s+monthly\s+only[\s\S]{0,60}no\s+self-serve\s+annual/i },
  { desc: "Open-source core is free line", re: /open-source\s+core[\s\S]{0,40}completely\s+free/i },
  { desc: "Playground (Free) $0 and 1 seat", re: /Playground\s*\(Free\)[\s\S]{0,80}\$0[\s\S]{0,60}1\s+seat/i },
  { desc: "Pro $24/seat/mo monthly self-serve Stripe Checkout", re: /\$24\/seat\/mo[\s\S]{0,160}Stripe\s+Checkout/i },
  { desc: "Scale $624/workspace/mo 15 seats included", re: /\$624\/workspace\/mo[\s\S]{0,120}15\s+seats\s+included/i },
  { desc: "Scale 25x Pro base and +$24/extra seat/mo", re: /`?25x`?\s+Pro\s+base[\s\S]{0,80}`?\+\$24\/extra\s+seat\/mo/i },
  { desc: "Scale Contact Sales only", re: /Scale[\s\S]{0,200}Contact\s+Sales\s+only/i },
  { desc: "Enterprise unmetered across all 3 products", re: /Enterprise[\s\S]{0,180}Unmetered\s+across\s+all\s+3\s+products/i },
  { desc: "Pro Trial matches 1 Pro seat, pauses at limit, never billed", re: /Pro\s+Trial[\s\S]{0,240}1\s+Pro\s+seat[\s\S]{0,240}pauses\s+cleanly\s+at[\s\S]{0,60}never\s+billed/i },
  { desc: "Tests kept and Active flow clusters stock clarification (stay until deleted)", re: /Tests\s+kept\s+in\s+Cloud[\s\S]{0,80}Active\s+flow\s+clusters[\s\S]{0,80}stay\s+until\s+deleted/i },

  // Free 6 dimensions
  { desc: "Free 100 tests", re: /`?100`?\s+tests/i },
  { desc: "Free 200 CI replays/mo + cloud report upload cap + --local never stop", re: /`?200`?\s+CI\s+replays\/mo[\s\S]{0,80}cloud\s+report\s+upload\s+cap[\s\S]{0,60}--local[\s\S]{0,40}never\s+stop/i },
  { desc: "Free 10,000 K8s credits/mo", re: /`?10,000`?\s+K8s\s+credits\/mo/i },
  { desc: "Free 500 UI sessions/mo", re: /`?500`?\s+UI\s+sessions\/mo/i },
  { desc: "Free 25 active flow clusters", re: /`?25`?\s+active\s+flow\s+clusters/i },
  { desc: "Free 200 UI CI runs/mo", re: /`?200`?\s+UI\s+CI\s+runs\/mo/i },

  // Pro 6 dimensions
  { desc: "Pro 1,000 tests", re: /`?1,000`?\s+tests/i },
  { desc: "Pro 2,000 CI replays/mo", re: /`?2,000`?\s+CI\s+replays\/mo/i },
  { desc: "Pro 25,000 K8s credits/mo", re: /`?25,000`?\s+K8s\s+credits\/mo/i },
  { desc: "Pro 5,000 UI sessions/mo", re: /`?5,000`?\s+UI\s+sessions\/mo/i },
  { desc: "Pro 250 active flow clusters", re: /`?250`?\s+active\s+flow\s+clusters/i },
  { desc: "Pro 2,000 UI CI runs/mo", re: /`?2,000`?\s+UI\s+CI\s+runs\/mo/i },

  // Scale 6 dimensions
  { desc: "Scale 25,000 tests", re: /`?25,000`?\s+tests/i },
  { desc: "Scale 50,000 CI replays/mo", re: /`?50,000`?\s+CI\s+replays\/mo/i },
  { desc: "Scale 625,000 K8s credits/mo", re: /`?625,000`?\s+K8s\s+credits\/mo/i },
  { desc: "Scale 125,000 UI sessions/mo", re: /`?125,000`?\s+UI\s+sessions\/mo/i },
  { desc: "Scale 6,250 active flow clusters", re: /`?6,250`?\s+active\s+flow\s+clusters/i },
  { desc: "Scale 50,000 UI CI runs/mo", re: /`?50,000`?\s+UI\s+CI\s+runs\/mo/i },

  // 6 byte-identical metered overage rates (including /mo on stock dimensions)
  { desc: "Overage UM tests $1.50 / 100 extra tests/mo", re: /\$1\.50 \/ 100 extra tests\/mo/ },
  { desc: "Overage UM CI replays $0.01 / extra CI replay", re: /\$0\.01 \/ extra CI replay/ },
  { desc: "Overage K8s credits $10 / 10,000 extra credits", re: /\$10 \/ 10,000 extra credits/ },
  { desc: "Overage UI sessions $0.25 / 100 extra sessions", re: /\$0\.25 \/ 100 extra sessions/ },
  { desc: "Overage UI active flow clusters $0.05 / extra active flow cluster/mo", re: /\$0\.05 \/ extra active flow cluster\/mo/ },
  { desc: "Overage UI CI runs $0.01 / extra CI run", re: /\$0\.01 \/ extra CI run/ },

  // Spend cap scoped to UI Testing overage only, sampling & grandfathering
  { desc: "Default UI Testing spend caps $100/mo Pro and $500/mo Scale", re: /Default\s+UI\s+Testing\s+spend\s+caps[\s\S]{0,40}\$100\/mo[\s\S]{0,40}Pro[\s\S]{0,40}\$500\/mo[\s\S]{0,40}Scale/i },
  { desc: "$0 blocks UI Testing overage ($0.00 UI Testing overage allowed)", re: /\$0`?\s+blocks\s+UI\s+Testing\s+overage[\s\S]{0,80}\$0\.00`?\s+UI\s+Testing\s+overage\s+allowed/i },
  { desc: "UM & K8s overages metered without a spend cap / uncapped", re: /Unit\s*&\s*Mock\s+Testing\s+and\s+Kubernetes\s+Integration\s+Testing\s+overages\s+are\s+(?:metered\s+without\s+a\s+spend\s+cap|uncapped)/i },
  { desc: "Disabling UI Testing spend cap with confirmation allows unlimited UI Testing overage", re: /Disable\s+UI\s+Testing\s+spend\s+cap[\s\S]{0,80}confirm/i },
  { desc: "Capture sampling rate (0, 100%]", re: /\(0,\s*100%\]/ },
  { desc: "Grandfathered paid customers stay on grandfathered pricing automatically", re: /grandfathered\s+pricing\s+and\s+contract\s+terms\s+automatically/i },
];

function verifyContent(label, text) {
  for (const { desc, re } of PLANS_BILLING_REQUIRED) {
    check(re.test(text), `${label}: missing ${desc}`);
  }
  for (const { name, re } of FORBIDDEN_PATTERNS) {
    check(!re.test(text), `${label}: must not contain ${name}`);
  }
}

// 1. Source markdown & sidebar checks
const plansRel = "versioned_docs/version-4.0.0/keploy-cloud/plans-and-billing.md";
const plansSrc = readRel(plansRel);
verifyContent(plansRel, plansSrc);

const sidebarSrc = readRel("versioned_sidebars/version-4.0.0-sidebars.json");
check(
  sidebarSrc.includes('"keploy-cloud/plans-and-billing"'),
  "versioned_sidebars/version-4.0.0-sidebars.json: must list keploy-cloud/plans-and-billing"
);

const crossLinkedFiles = [
  "versioned_docs/version-4.0.0/ui-capture/limits.md",
  "versioned_docs/version-4.0.0/ui-capture/sessions-and-sampling.md",
  "versioned_docs/version-4.0.0/developer/overview.md",
  "versioned_docs/version-4.0.0/developer/ci.md",
  "versioned_docs/version-4.0.0/universal-mocker/guides/ci.md",
  "versioned_docs/version-4.0.0/keploy-explained/integration-testing-faq.md",
  "content/llms-root.txt",
  "content/llms-full-root.txt",
];

for (const rel of crossLinkedFiles) {
  const src = readRel(rel);
  check(
    src.includes("plans-and-billing"),
    `${rel}: must cross-link to plans-and-billing`
  );
  for (const { name, re } of FORBIDDEN_PATTERNS) {
    check(!re.test(src), `${rel}: must not contain ${name}`);
  }
}

// Specific cross-file number, byte-identical overage rate, and spend-cap scope checks
const uiLimitsSrc = readRel("versioned_docs/version-4.0.0/ui-capture/limits.md");
check(
  uiLimitsSrc.includes("$0.25 / 100 extra sessions") &&
    uiLimitsSrc.includes("$0.05 / extra active flow cluster/mo") &&
    uiLimitsSrc.includes("$0.01 / extra CI run"),
  "ui-capture/limits.md: must state all 3 byte-identical UI Testing overage rates (including /mo on active flow cluster)"
);
check(
  uiLimitsSrc.includes("blocks UI Testing overage") &&
    /Unit & Mock Testing and Kubernetes Integration Testing overages are metered without a spend cap/i.test(uiLimitsSrc),
  "ui-capture/limits.md: must scope spend cap to UI Testing overage only"
);
check(
  /\(0,\s*100%\]/.test(uiLimitsSrc),
  "ui-capture/limits.md: must state capture sampling rate (0, 100%]"
);

const umCiSrc = readRel("versioned_docs/version-4.0.0/universal-mocker/guides/ci.md");
check(
  /200[\s\S]{0,60}cloud\s+report\s+upload\s+cap[\s\S]{0,60}--local[\s\S]{0,40}never\s+stop/i.test(umCiSrc),
  "universal-mocker/guides/ci.md: must state Free 200 CI replay cloud report upload cap never stops local/CI replays"
);
check(
  umCiSrc.includes("$1.50 / 100 extra tests/mo") && umCiSrc.includes("$0.01 / extra CI replay"),
  "universal-mocker/guides/ci.md: must state byte-identical UM overage rates ($1.50 / 100 extra tests/mo and $0.01 / extra CI replay)"
);
check(
  !/protected by a `?\$100\/mo`? default spend cap/i.test(umCiSrc) &&
    !/with a `?\$500\/mo`? default spend cap/i.test(umCiSrc) &&
    /spend caps apply to UI Testing overage only/i.test(umCiSrc),
  "universal-mocker/guides/ci.md: must state UM overage is uncapped and spend caps apply to UI Testing overage only"
);

const devOverviewSrc = readRel("versioned_docs/version-4.0.0/developer/overview.md");
check(
  devOverviewSrc.includes("$10 / 10,000 extra credits"),
  "developer/overview.md: must state byte-identical K8s overage rate ($10 / 10,000 extra credits)"
);

// 2. Built HTML checks when buildDir is passed
const buildDir = process.argv[2] ? path.resolve(process.argv[2]) : null;
if (buildDir) {
  const plansHtmlPath = path.join(buildDir, "keploy-cloud", "plans-and-billing", "index.html");
  check(fs.existsSync(plansHtmlPath), `Built HTML missing: ${plansHtmlPath}`);
  if (fs.existsSync(plansHtmlPath)) {
    const html = fs.readFileSync(plansHtmlPath, "utf8");
    const visible = stripTagsAndScripts(html);
    verifyContent(`Built HTML (${plansHtmlPath})`, visible);
    const chipBlockMatch = html.match(/<div class="product-tier-chips">([\s\S]*?)<\/div>/);
    check(
      Boolean(chipBlockMatch && chipBlockMatch[1].includes(">Pro</span>") && !chipBlockMatch[1].includes(">Teams</span>")),
      `Built HTML (${plansHtmlPath}): ProductTier chip must render "Pro" (not "Teams")`
    );
  }

  for (const [section, slug, needle] of [
    ["ui-capture", "limits", "$0.05 / extra active flow cluster/mo"],
    ["universal-mocker/guides", "ci", "$1.50 / 100 extra tests/mo"],
    ["developer", "overview", "$10 / 10,000 extra credits"],
  ]) {
    const htmlPath = path.join(buildDir, section, slug, "index.html");
    check(fs.existsSync(htmlPath), `Built HTML missing: ${htmlPath}`);
    if (fs.existsSync(htmlPath)) {
      const visible = stripTagsAndScripts(fs.readFileSync(htmlPath, "utf8"));
      check(
        visible.includes(needle),
        `Built HTML (${htmlPath}): missing expected text "${needle}"`
      );
      for (const { name, re } of FORBIDDEN_PATTERNS) {
        check(!re.test(visible), `Built HTML (${htmlPath}): must not contain ${name}`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`Pricing docs verification FAILED (${errors.length} error(s) out of ${checksRun} checks):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `OK: pricing docs verified (${checksRun} checks passed${buildDir ? `, including built HTML in ${buildDir}` : " (source)"})`
);
