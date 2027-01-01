// Old docs URLs and the pages that replaced them. Bookmarks, search results,
// blog posts, other sites and published packages still link to an old URL, so
// it must keep working for good. The site is served from S3, which does not
// read static/_redirects, so @docusaurus/plugin-client-redirects (in
// docusaurus.config.js) writes a page at each `from` that sends the browser on
// to its `to`. The build fails if a `to` page does not exist.
//
// When a page moves, add its old and new URL here in the same change.
// scripts/verify-moved-urls.js reads this list and checks, in the built site,
// that each `from` redirects to its `to` in one hop, and that the `to` page
// (and its #fragment, when it names one) is there.
module.exports = [
  // The README of @keploy/capture-sdk 3.0.1, on npm. Its other link,
  // /ui-capture/install-sdk/, is a page of its own.
  // scripts/verify-ui-capture-sdk-links.js keeps every link the SDK ships
  // resolvable.
  {from: "/ui-capture/overview/", to: "/running-keploy/ui-capture/"},
  // Pages that moved into the Universal Mocker section.
  {
    from: "/running-keploy/mock-quickstart/",
    to: "/universal-mocker/mock-quickstart/",
  },
  {
    from: "/running-keploy/mock-your-tests/",
    to: "/universal-mocker/mock-your-tests/",
  },
  // "All install options" (server/installation) merged into the Record and
  // replay page. The old #1-install-the-cli and #2-sign-in anchors are kept
  // there as hidden anchors.
  {from: "/server/installation/", to: "/server/install/"},
  // The four VS Code pages merged into one section, /universal-mocker/vscode/.
  // The extension itself links to /running-keploy/utg-vscode-extension/#requirements;
  // the overview keeps that anchor.
  {
    from: "/running-keploy/utg-vscode-extension/",
    to: "/universal-mocker/vscode/",
  },
  {
    from: "/universal-mocker/quickstarts/vscode/",
    to: "/universal-mocker/vscode/",
  },
  {
    from: "/universal-mocker/walkthroughs/vscode/",
    to: "/universal-mocker/vscode/",
  },
  // The older Kubernetes pages, replaced by the Traffic Replay section. Each
  // old URL goes to the page that now covers the same step.
  {
    from: "/quickstart/k8s-proxy/",
    to: "/traffic-replay/quickstart/kubernetes/",
  },
  {from: "/quickstart/k8s-proxy-overview/", to: "/traffic-replay/overview/"},
  {
    from: "/quickstart/k8s-proxy-developer-workflow/",
    to: "/traffic-replay/review-test-changes/",
  },
  {
    from: "/quickstart/k8s-proxy-llm-workflow/",
    to: "/traffic-replay/coding-agents/",
  },
  // Tag pages with no page left under their tag. Each goes to the page that
  // replaced the pages it listed.
  {
    from: "/tags/developer-workflow/",
    to: "/traffic-replay/review-test-changes/",
  },
  {
    from: ["/tags/record-and-replay/", "/tags/vs-code-extension/"],
    to: "/universal-mocker/vscode/",
  },
  {
    from: ["/tags/devs/", "/tags/software-quality/"],
    to: "/quickstart/code-coverage/",
  },
  // Old URLs that keploy.io blog and landing pages still link to.
  {from: "/introduction/", to: "/keploy-explained/introduction/"},
  // Short pages nothing linked to, covered by the page each one goes to.
  {from: "/server/sdk-installation/", to: "/quickstart/code-coverage/"},
  {
    from: "/hacktoberfest/code-contribution/",
    to: "/keploy-explained/contribution-guide/",
  },
  {
    from: "/advanced/test-templatisation/",
    to: "/running-keploy/keploy-templatize/",
  },
  {from: "/cli/commands/", to: "/running-keploy/cli-commands/"},
  {from: "/features/testing/", to: "/operation/test-operations/"},
  {
    from: "/server/sdk-installation/typescript/",
    to: "/server/sdk-installation/javascript/",
  },
  {from: "/ci-cd/", to: "/ci-cd/overview/"},
  // Old URLs Search Console still reports as 404 (14 Dec 2026). They go to the
  // current pages: the 1.0.0 originals are noindexed and their install
  // commands no longer work.
  {
    from: [
      "/go/installation/",
      "/java/installation/",
      "/server/server-installation/",
    ],
    to: "/server/install/",
  },
  {
    from: "/typescript/installation/",
    to: "/server/sdk-installation/javascript/",
  },
  {
    from: "/keploy-explained/faq/",
    to: "/keploy-explained/api-testing-faq/",
  },
  {
    from: "/java/run-your-first-app-tutorial/",
    to: "/quickstart/samples-java/",
  },
  {from: "/keploy-explained/coverage/", to: "/developer/coverage/"},
  {
    from: "/hacktoberfest/non-code/",
    to: "/hacktoberfest/no-code-contribution/",
  },
  // MCP setup is a section of this page.
  {
    from: "/keploy-cloud/mcp/",
    to: "/running-keploy/agent-test-generation/#mcp-server-recommended-for-ai-agents",
  },
  {
    from: "/api-testing/chrome-extension/",
    to: "/running-keploy/api-testing-chrome-extension/",
  },
  // Windows local HTTPS guide moved into Traffic Replay -> Run locally.
  {
    from: "/running-keploy/windows-tls/",
    to: "/traffic-replay/run-locally/windows/",
  },
];
