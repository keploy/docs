import React from "react";
import {
  SiClaude,
  SiGithubcopilot,
  SiGooglegemini,
  SiOpenai,
} from "react-icons/si";

// The stacked logos of the coding agents Keploy works with (see
// running-keploy/use-with-ai-agents.md). Cursor, Windsurf and Antigravity
// have no icon in react-icons, so they are counted in the "+3" chip.
const AGENTS = [
  {key: "claude", Icon: SiClaude, label: "Claude Code"},
  {key: "codex", Icon: SiOpenai, label: "Codex"},
  {key: "gemini", Icon: SiGooglegemini, label: "Gemini"},
  {key: "copilot", Icon: SiGithubcopilot, label: "GitHub Copilot"},
];

export default function AgentLogos({size = "md"}) {
  return (
    <span className={`kd-logos kd-logos--${size}`} aria-hidden="true">
      {AGENTS.map(({key, Icon}) => (
        <span key={key} className={`kd-logo kd-logo--${key}`}>
          <Icon />
        </span>
      ))}
      <span className="kd-logo kd-logo--more">+3</span>
    </span>
  );
}
