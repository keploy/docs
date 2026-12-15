// The documentation-use notice, in one place. It is shown in the "Usage
// terms" modal (src/components/UsageTermsNotice.js), put in each page's
// HTML right under the title, written at the top of every Markdown copy and
// llms.txt / llms-full.txt (docusaurus-plugin-llms, usageNotice option), and
// summarised in each article's JSON-LD (copyrightNotice / license).
//
// The NOTICE wording was supplied by counsel: change it only with their
// sign-off.

const YEAR = new Date().getFullYear();

const LICENSE_URL = "https://keploy.io/docs/documentation-license/";
const AI_POLICY_URL = "https://keploy.io/docs/ai-access-policy/";

const COPYRIGHT = `© ${YEAR} Keploy Inc. All rights reserved.`;

const NOTICE =
  "This documentation is publicly accessible for learning, integration and " +
  "legitimate search indexing. Unauthorized reproduction, redistribution, " +
  "automated extraction, reverse engineering or use in developing competing " +
  "products, including through AI agents and large language models, is " +
  "prohibited under the Keploy Documentation License. Keploy reserves the " +
  "right to pursue legal remedies against responsible individuals and " +
  "organizations.";

const CODE_SAMPLES =
  "Code samples in the documentation are licensed under the Apache License " +
  "2.0, so you can copy them into your own projects.";

// The block written at the top of every Markdown copy and llms file.
const MARKDOWN_NOTICE =
  `> **Usage terms.** ${COPYRIGHT} ${NOTICE} ${CODE_SAMPLES}\n` +
  `> Keploy Documentation License: ${LICENSE_URL}\n` +
  `> AI & Automated Access Policy: ${AI_POLICY_URL}`;

module.exports = {
  YEAR,
  LICENSE_URL,
  AI_POLICY_URL,
  COPYRIGHT,
  NOTICE,
  CODE_SAMPLES,
  MARKDOWN_NOTICE,
};
