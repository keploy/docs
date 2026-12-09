// Maps each docs page pathname to its allowlisted KEPLOY_ENTRY telemetry token
// (matched by the Keploy CLI telemetry allowlist). Unknown paths fall back to
// "docs_other" so free text never reaches CLI telemetry.

const PATH_TO_ENTRY = {
  "universal-mocker/mock-quickstart": "docs_um_quickstart",
  "universal-mocker/overview": "docs_um_overview",
  "universal-mocker/mock-your-tests": "docs_um_mock_your_tests",
  "universal-mocker/guides/ci": "docs_um_ci",
  "universal-mocker/guides/keploy-yml-and-lock": "docs_um_keploy_yml",
  "universal-mocker/quickstarts/go": "docs_um_go",
  "universal-mocker/quickstarts/java": "docs_um_java",
  "universal-mocker/quickstarts/jest": "docs_um_jest",
  "universal-mocker/quickstarts/playwright": "docs_um_playwright",
  "universal-mocker/quickstarts/docker-compose": "docs_um_docker_compose",
  "traffic-replay/quickstart/kubernetes": "docs_k8s",
  "keploy-cloud/kubernetes": "docs_k8s",
  "traffic-replay/connect-cluster": "docs_k8s_connect",
  "traffic-replay/record-traffic": "docs_k8s_record",
  "traffic-replay/run-a-replay": "docs_k8s_replay",
  "traffic-replay/auto-replay": "docs_k8s_auto_replay",
  "traffic-replay/run-in-ci": "docs_k8s_ci",
  "traffic-replay/review-test-changes": "docs_k8s_review",
  "traffic-replay/keep-tests-current": "docs_k8s_keep_current",
  "traffic-replay/coding-agents": "docs_k8s_coding_agents",
  "ui-capture/quickstart-dashboard": "docs_ui_quickstart",
  "ui-capture/install-sdk": "docs_ui_install_sdk",
  "ui-capture/cli": "docs_ui_cli",
  "running-keploy/ui-capture": "docs_ui_cli",
  "ui-capture/ci": "docs_ui_ci",
  "developer/setup": "docs_dev_setup",
  "developer/record": "docs_dev_record",
  "developer/ci": "docs_dev_ci",
  "ci-cd/github": "docs_ci_github",
  "server/install": "docs_server_install",
  "server/installation": "docs_server_install",
};

const AGENT_PROMPT_ENTRIES = new Set([
  "docs_home",
  "docs_other",
  ...Object.values(PATH_TO_ENTRY),
]);

function normalizeDocPath(pathname) {
  let clean = String(pathname || "")
    .trim()
    .split(/[?#]/)[0]
    .replace(/^\/+/, "")
    .replace(/\/+$/, "")
    .replace(/\.mdx?$/i, "")
    .toLowerCase();
  clean = clean.replace(/^docs\/(?:v?[0-9.]+\/)?/, "");
  return clean;
}

function entryForPathname(pathname) {
  const key = normalizeDocPath(pathname);
  return Object.prototype.hasOwnProperty.call(PATH_TO_ENTRY, key)
    ? PATH_TO_ENTRY[key]
    : "docs_other";
}

function formatAgentPromptCopy(bodyText, pathname, reference, explicitEntry) {
  const normalizedExplicit =
    typeof explicitEntry === "string" ? explicitEntry.trim().toLowerCase() : "";
  const entry = AGENT_PROMPT_ENTRIES.has(normalizedExplicit)
    ? normalizedExplicit
    : entryForPathname(pathname);
  const envLine = `Prefix each \`keploy\` command you run with KEPLOY_ENTRY=${entry} (for example, \`KEPLOY_ENTRY=${entry} keploy ...\`, never inside \`-c\`) so Keploy knows which docs page you started from; NEVER export it for the whole shell or write, save, or persist it into repository files, scripts, \`.env\` files, or CI configs.`;
  return `${bodyText}\n\n${envLine}\n\nREFERENCE ${reference}`;
}

module.exports = {
  AGENT_PROMPT_ENTRIES,
  PATH_TO_ENTRY,
  entryForPathname,
  formatAgentPromptCopy,
};
