// The products that get their own llms.txt and llms-full.txt, one pair per
// entry, written by docusaurus-plugin-llms (Keploy's patch) from the named
// sidebar of the current docs version.
//
// Read by docusaurus.config.js (the plugin's productFiles option) and by
// scripts/verify-llms-txt.js, so a product added here is generated and
// checked without touching either file.
module.exports = [
  {
    dir: "traffic-replay",
    sidebar: "trafficReplay",
    title: "Traffic Replay",
  },
  {
    dir: "universal-mocker",
    sidebar: "universalMocker",
    title: "Universal Mocker",
  },
  {dir: "ui-testing", sidebar: "uiTesting", title: "UI Testing"},
];
