import React from "react";
import MDXComponents from "@theme-original/MDXComponents";
import {ActionsAfterTitle} from "@site/src/components/PageActionsAfterTitle";
import Tabs from "@theme/Tabs";
import TabItem from "@theme/TabItem";
import {
  Steps,
  CardGrid,
  Card,
  Enterprise,
  Lifecycle,
  Screenshot,
  Architecture,
  MockerArchitecture,
  RecordReplayDiagram,
  ConnectDiagram,
  CaptureModesDiagram,
  AutoReplayTimeline,
  CaptureFlowDiagram,
  CiOutcomesDiagram,
  BranchStatesDiagram,
  PlatformPicker,
  QuickstartSummary,
  AgentPrompt,
  Platform,
  CLI,
  Console,
  VSCode,
  TestSuite,
  RunningApp,
} from "@site/src/components/docs";

// Components every doc page can use without an import (see
// src/components/docs/index.js).
const OriginalH1 = MDXComponents.h1;

export default {
  ...MDXComponents,
  // A page's own `# Title` gets the "Copy as Markdown" row under it.
  h1: (props) => (
    <>
      <OriginalH1 {...props} />
      <ActionsAfterTitle />
    </>
  ),
  Tabs,
  TabItem,
  Steps,
  CardGrid,
  Card,
  Enterprise,
  Lifecycle,
  Screenshot,
  Architecture,
  MockerArchitecture,
  RecordReplayDiagram,
  ConnectDiagram,
  CaptureModesDiagram,
  AutoReplayTimeline,
  CaptureFlowDiagram,
  CiOutcomesDiagram,
  BranchStatesDiagram,
  PlatformPicker,
  QuickstartSummary,
  AgentPrompt,
  Platform,
  CLI,
  Console,
  VSCode,
  TestSuite,
  RunningApp,
};
