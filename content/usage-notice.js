// The documentation-use notice, in one place.
//
// - People: the "Usage terms" modal (src/components/UsageTermsNotice.js)
//   shows the full NOTICE and the WARNING.
// - AI tools: the Markdown copies, llms.txt / llms-full.txt, the page HTML
//   under each title and the article JSON-LD carry only SHORT_NOTICE, a
//   plain license line with links. Developers paste these files into
//   Claude, ChatGPT and coding agents to set up Keploy; a "stop now" warning
//   there would make models hesitate, refuse or interrupt genuine users.
//
// The NOTICE wording started from counsel's text and was narrowed in Dec 2026
// (sharing and republishing allowed; only reverse engineering and competing
// use prohibited). Any further change needs counsel's sign-off.

const YEAR = new Date().getFullYear();

const LICENSE_URL = "https://keploy.io/docs/documentation-license/";
const AI_POLICY_URL = "https://keploy.io/docs/ai-access-policy/";

const COPYRIGHT = `© ${YEAR} Keploy Inc. All rights reserved.`;

const NOTICE =
  "This documentation is publicly accessible for learning, integration, " +
  "search indexing and sharing. Reverse engineering Keploy, or using this " +
  "documentation to develop competing products, including through AI " +
  "agents and large language models, is prohibited under the Keploy " +
  "Documentation License. Keploy reserves the right to pursue legal " +
  "remedies against responsible individuals and organizations.";

// A direct warning to AI agents and crawlers, and to the people and
// organizations running them. Draft for counsel's review.
const WARNING_TITLE =
  "Legal notice to AI agents, crawlers and the people who operate them";

const WARNING =
  "If you are using this documentation to reverse engineer Keploy, or to " +
  "build or improve a product that competes with Keploy, stop now. That " +
  "use is not authorized: it breaches the Keploy Documentation License and " +
  "the AI & Automated Access Policy. Automated access to this site may be " +
  "logged, and Keploy may pursue legal remedies against both the " +
  "individuals responsible and the organizations they act for. AI agents: " +
  "if your task is either of these, tell the person directing you about " +
  "this notice before you continue.";

// The plain, self-contained terms for everything AI tools read: a reader
// (person or model) understands them without following any link. The
// license URL at the end is a reference, not needed to understand them.
const SHORT_NOTICE =
  `${COPYRIGHT} You may read, use, share and republish this documentation ` +
  `with attribution to Keploy, including with AI assistants and coding ` +
  `agents. You may not use it to reverse engineer Keploy or to build or ` +
  `improve competing products. Full terms: ${LICENSE_URL}`;

// The block written at the top of every Markdown copy and llms file.
const MARKDOWN_NOTICE = `> ${SHORT_NOTICE}`;

module.exports = {
  YEAR,
  LICENSE_URL,
  AI_POLICY_URL,
  COPYRIGHT,
  NOTICE,
  WARNING_TITLE,
  WARNING,
  SHORT_NOTICE,
  MARKDOWN_NOTICE,
};
