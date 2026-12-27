import React from "react";
import {usePluginData} from "@docusaurus/useGlobalData";
import DefaultNavbarItem from "@theme/NavbarItem/DefaultNavbarItem";

// Navbar item `custom-vscodeInstalls`: the VS Code mark plus the extension's
// install count, next to GitHub, as on keploy.io. The count comes from
// plugins/vscode-installs at build time. The mark is drawn in CSS
// (.header-vscode-link::before in custom.css), like GitHub and Slack.
// `html` (not `label`) keeps Docusaurus from adding its external-link arrow.
const VSCODE_EXTENSION_URL =
  "https://marketplace.visualstudio.com/items?itemName=Keploy.keployio";

export default function VsCodeInstallsNavbarItem({mobile, ...props}) {
  const {installs} = usePluginData("vscode-installs");
  return (
    <DefaultNavbarItem
      {...props}
      mobile={mobile}
      href={VSCODE_EXTENSION_URL}
      className="header-vscode-link"
      aria-label={`Keploy for VS Code, ${installs} installs`}
      html={
        mobile
          ? `Keploy for VS Code <span class="kd-nav-count">${installs} installs</span>`
          : `<span class="kd-nav-count">${installs}</span>`
      }
    />
  );
}
