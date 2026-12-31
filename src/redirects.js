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
  // The old Kubernetes developer guide. It was in no sidebar and repeated the
  // Traffic Replay guides, so each page goes to the guide for the same task.
  // The "Check coverage" page stays where it is.
  // The developer workflow overview is now the Traffic Replay overview.
  {from: "/developer/overview/", to: "/traffic-replay/overview/"},
  // Installing the Keploy proxy in a cluster is now "Connect a cluster".
  {from: "/developer/setup/", to: "/traffic-replay/connect-cluster/"},
  // Recording a deployment's live traffic is now "Record traffic".
  {from: "/developer/record/", to: "/traffic-replay/record-traffic/"},
  // Replaying on every pull request is now "Run on every pull request".
  {from: "/developer/ci/", to: "/traffic-replay/run-in-ci/"},
  // Triaging and fixing a failed replay is now part of "Review test changes".
  {
    from: "/developer/fix-failing-tests/",
    to: "/traffic-replay/review-test-changes/",
  },
  // Hand-editing recorded tests is no longer documented. The page that covers
  // keeping tests correct (delete and re-record) is the closest match.
  {
    from: "/developer/edit-test-data/",
    to: "/traffic-replay/keep-tests-current/",
  },
  // Replaying on demand is now "Run a replay".
  {from: "/developer/manual-replay/", to: "/traffic-replay/run-a-replay/"},
  // Replaying new recordings on a schedule is now "Auto-replay".
  {from: "/developer/auto-replay/", to: "/traffic-replay/auto-replay/"},
  // Install pages that repeated the install pages in the sidebar. Each goes to
  // the sidebar page for the same operating system.
  {
    from: "/server/windows/installation/",
    to: "/installation/windows-installation/",
  },
  {
    from: "/server/linux/installation/",
    to: "/installation/linux-installation/",
  },
  {
    from: "/server/macos/installation/",
    to: "/installation/macos-installation/",
  },
  // The page that only asked which operating system you use. The Install page
  // already covers all three.
  {from: "/server/", to: "/server/install/"},
  // The old Kubernetes setup pages. The Kubernetes quickstart now covers
  // connecting a cluster to Keploy. The local Kind cluster steps moved into
  // the ArgoCD and Flux guides.
  {
    from: "/keploy-cloud/kubernetes/",
    to: "/traffic-replay/quickstart/kubernetes/",
  },
  {
    from: "/keploy-cloud/kubernetes-local-setup/",
    to: "/traffic-replay/quickstart/kubernetes/",
  },
  // API Testing pages that repeated a newer page on the same topic.
  // AI test generation: the same steps, in the maintained guide.
  {
    from: "/running-keploy/test-generate/",
    to: "/running-keploy/generate-api-tests-using-ai/",
  },
  // Test run reports: the maintained page covers the same report views.
  {
    from: "/running-keploy/test-run-reports/",
    to: "/running-keploy/api-testing-run-report/",
  },
  // Short guides from the first docs, each to one feature. The page that
  // documents that feature now takes its place.
  {from: "/operation/web-ui-operations/", to: "/keploy-cloud/keploy-console/"},
  {
    from: "/operation/record-operations/",
    to: "/traffic-replay/record-traffic/",
  },
  {from: "/operation/test-operations/", to: "/traffic-replay/run-a-replay/"},
  {
    from: "/operation/browser-extension-operations/",
    to: "/running-keploy/api-testing-chrome-extension/",
  },
  // The index of those stubs has no page of its own to go to, so it goes to
  // the docs home.
  {from: "/operation/", to: "/"},
  // The VS Code extension docs were merged into one section.
  {
    from: "/keploy-explained/integrations-vscode/",
    to: "/universal-mocker/vscode/",
  },
  // Unit Test Generator (UTG) pages. UTG is a different product (an AI PR
  // agent that writes new unit tests), but its URLs are kept alive by sending
  // them to the Universal Mocker, Keploy's route for unit tests. Each goes to
  // the closest page, and to the overview where nothing is close.
  {
    // Unit testing basics: Universal Mocker is the route for unit tests.
    from: "/running-keploy/about-unit-testing/",
    to: "/universal-mocker/overview/",
  },
  {
    // The UTG introduction: the Universal Mocker overview is its replacement.
    from: "/running-keploy/unit-test-generator/",
    to: "/universal-mocker/overview/",
  },
  {
    // How UTG works, matched with how the Universal Mocker works.
    from: "/running-keploy/unit-test-architecture/",
    to: "/universal-mocker/how-it-works/",
  },
  {
    // No Universal Mocker page covers the PR Agent, so it goes to the overview.
    from: "/running-keploy/utg-pr-agent/",
    to: "/universal-mocker/overview/",
  },
  {
    // PR Agent source control integrations: same, no matching page.
    from: "/keploy-explained/integrations-pr-agent/",
    to: "/universal-mocker/overview/",
  },
  {
    // UTG FAQ has no matching page, so it goes to the overview.
    from: "/keploy-explained/unit-testing-faq/",
    to: "/universal-mocker/overview/",
  },
  {
    // Best practices for unit testing: closest is mocking your own tests.
    from: "/keploy-explained/utg-best-practices/",
    to: "/universal-mocker/mock-your-tests/",
  },
  // Old URLs that keploy.io blog and landing pages still link to.
  {from: "/introduction/", to: "/keploy-explained/introduction/"},
  {
    from: "/advanced/test-templatisation/",
    to: "/running-keploy/keploy-templatize/",
  },
  {from: "/cli/commands/", to: "/running-keploy/cli-commands/"},
  {from: "/features/testing/", to: "/traffic-replay/run-a-replay/"},
  {
    from: "/server/sdk-installation/typescript/",
    to: "/server/sdk-installation/javascript/",
  },
  {from: "/ci-cd/", to: "/ci-cd/overview/"},
  // Windows local HTTPS guide moved into Traffic Replay -> Run locally.
  {
    from: "/running-keploy/windows-tls/",
    to: "/traffic-replay/run-locally/windows/",
  },
];
