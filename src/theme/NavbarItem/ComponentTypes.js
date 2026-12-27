import ComponentTypes from "@theme-original/NavbarItem/ComponentTypes";
import VsCodeInstallsNavbarItem from "@site/src/components/VsCodeInstallsNavbarItem";

// Adds the VS Code install count item (`type: "custom-vscodeInstalls"` in
// docusaurus.config.js) to Docusaurus's built-in navbar item types.
export default {
  ...ComponentTypes,
  "custom-vscodeInstalls": VsCodeInstallsNavbarItem,
};
