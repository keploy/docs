/*
 * VS Code extension install count, shown next to GitHub in the navbar
 * (navbar item `custom-vscodeInstalls`, src/components/VsCodeInstallsNavbarItem.js).
 *
 * Fetched once per build from the VS Code Marketplace with the same query and
 * the same number format keploy.io uses (landing repo: lib/fetchStats.ts), so
 * both sites show the same figure. Readers' browsers never call the
 * Marketplace. If the API is slow, down or returns no count, the build uses
 * FALLBACK instead, so a failed fetch can never fail the build.
 */
const EXTENSION_ID = "Keploy.keployio";
const FALLBACK = "1.2M+";
const TIMEOUT_MS = 3000;

// 1234 -> "1.2K+", 123456 -> "123K+", 1234567 -> "1.2M+" (as on keploy.io).
function formatInstalls(count) {
  if (count >= 1_000_000) {
    const m = Math.round((count / 1_000_000) * 10) / 10;
    return `${m.toString().replace(/\.0$/, "")}M+`;
  }
  if (count >= 100_000) return `${Math.round(count / 1_000)}K+`;
  if (count >= 1_000) {
    const k = Math.round((count / 1_000) * 10) / 10;
    return `${k.toString().replace(/\.0$/, "")}K+`;
  }
  return `${count}+`;
}

async function fetchInstalls() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(
      "https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json;api-version=7.1-preview.1",
        },
        body: JSON.stringify({
          filters: [{criteria: [{filterType: 7, value: EXTENSION_ID}]}],
          flags: 914,
        }),
        signal: controller.signal,
      }
    );
    if (!res.ok) throw new Error(`Marketplace responded ${res.status}`);
    const data = await res.json();
    const count = data.results?.[0]?.extensions?.[0]?.statistics?.find(
      (s) => s.statisticName === "install"
    )?.value;
    if (!Number.isFinite(count) || count <= 0) {
      throw new Error("Marketplace returned no install count");
    }
    return formatInstalls(count);
  } finally {
    clearTimeout(timer);
  }
}

module.exports = function vscodeInstallsPlugin() {
  return {
    name: "vscode-installs",
    async loadContent() {
      try {
        return {installs: await fetchInstalls()};
      } catch (err) {
        console.warn(
          `[vscode-installs] using fallback ${FALLBACK}: ${err.message}`
        );
        return {installs: FALLBACK};
      }
    },
    async contentLoaded({content, actions}) {
      actions.setGlobalData(content);
    },
  };
};

module.exports.formatInstalls = formatInstalls;
