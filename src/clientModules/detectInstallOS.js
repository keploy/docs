// Pre-select the reader's operating system in the install tabs.
//
// Tabs that share groupId="install-os" read their selection from
// localStorage ("docusaurus.tab.install-os"). If the reader hasn't picked a
// tab before, store the OS we detect so a macOS or Windows reader doesn't
// land on the Linux tab. A choice the reader made is never overwritten.
import ExecutionEnvironment from "@docusaurus/ExecutionEnvironment";

const KEY = "docusaurus.tab.install-os";

function detectOS() {
  const nav = window.navigator || {};
  const platform = (
    (nav.userAgentData && nav.userAgentData.platform) ||
    nav.platform ||
    nav.userAgent ||
    ""
  ).toLowerCase();
  if (platform.includes("mac")) return "macos";
  if (platform.includes("win")) return "windows";
  if (platform.includes("linux") || platform.includes("x11")) return "linux";
  return null;
}

if (ExecutionEnvironment.canUseDOM) {
  try {
    if (!window.localStorage.getItem(KEY)) {
      const os = detectOS();
      if (os) window.localStorage.setItem(KEY, os);
    }
  } catch (e) {
    // Storage can be blocked (private mode, strict settings); keep the default tab.
  }
}
