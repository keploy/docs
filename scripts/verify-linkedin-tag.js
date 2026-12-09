// Asserts that:
//   1. The static HTML does NOT load the LinkedIn Insight Tag or its noscript
//      pixel eagerly before marketing consent is granted.
//   2. The built client JS bundle carries the consent-gated LinkedIn Insight
//      Tag loader and the exact numeric Partner ID configured for the build.
//
// Catches both an accidental unconsented headTag regression and a broken
// LINKEDIN_PARTNER_ID override in CI.
//
// Usage: node scripts/verify-linkedin-tag.js <build dir>
const fs = require("fs");
const path = require("path");
const {
  DEFAULT_LINKEDIN_PARTNER_ID,
} = require("../src/cookieConsent/linkedinConfig");

const buildDir = process.argv[2] || "build";
const indexPath = path.join(buildDir, "index.html");
const html = fs.readFileSync(indexPath, "utf8");

const fail = (msg) => {
  console.error(`verify-linkedin-tag: ${msg} (${buildDir})`);
  process.exit(1);
};

if (html.includes("https://snap.licdn.com/li.lms-analytics/insight.min.js")) {
  fail("unconsented eager insight.min.js script found in build/index.html");
}
if (html.includes("px.ads.linkedin.com/collect")) {
  fail("unconsented eager LinkedIn noscript pixel found in build/index.html");
}

const jsDir = path.join(buildDir, "assets", "js");
if (!fs.existsSync(jsDir)) {
  fail(`missing client assets directory ${jsDir}`);
}

const jsFiles = fs
  .readdirSync(jsDir)
  .filter((name) => name.endsWith(".js") && !name.endsWith(".LICENSE.txt"));

let hasLoader = false;
let matchedPartnerId = null;

for (const file of jsFiles) {
  const content = fs.readFileSync(path.join(jsDir, file), "utf8");
  if (
    content.includes("https://snap.licdn.com/li.lms-analytics/insight.min.js")
  ) {
    hasLoader = true;
  }
  const match = content.match(
    /(?:\\?"linkedinPartnerId\\?"|linkedinPartnerId)\s*:\s*\\?"(\d+)\\?"/
  );
  if (match) {
    matchedPartnerId = match[1];
  }
}

if (!hasLoader) {
  fail("consent-gated insight.min.js loader is missing from client JS bundle");
}
if (!matchedPartnerId) {
  fail("numeric linkedinPartnerId is missing from built customFields bundle");
}

const expected = process.env.LINKEDIN_PARTNER_ID || DEFAULT_LINKEDIN_PARTNER_ID;
if (matchedPartnerId !== expected) {
  fail(
    `built linkedinPartnerId ${matchedPartnerId} does not match expected ${expected}`
  );
}

console.log(
  `verify-linkedin-tag: ok, consent-gated partner id ${matchedPartnerId} (no eager HTML tag)`
);
