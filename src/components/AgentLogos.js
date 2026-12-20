import React from "react";
import {
  SiClaude,
  SiGithubcopilot,
  SiGooglegemini,
  SiOpenai,
  SiWindsurf,
} from "react-icons/si";
import useBaseUrl from "@docusaurus/useBaseUrl";

// Cursor's mark, from Simple Icons (CC0): react-icons 5.6 has no icon for it.
function CursorIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23" />
    </svg>
  );
}

// Antigravity's mark is a blurred multicolour gradient; it is served as a
// file (static/img/agents/antigravity.svg) so its filter ids stay its own.
function AntigravityIcon() {
  return (
    <img
      src={useBaseUrl("/img/agents/antigravity.svg")}
      alt=""
      width="16"
      height="16"
      loading="lazy"
    />
  );
}

// The coding agents Keploy works with (running-keploy/use-with-ai-agents.md).
// The first SHOWN are always visible; the rest sit behind a "+N" chip and
// slide out when the row is hovered, focused or tapped.
const AGENTS = [
  {key: "claude", Icon: SiClaude, label: "Claude Code"},
  {key: "codex", Icon: SiOpenai, label: "Codex"},
  {key: "gemini", Icon: SiGooglegemini, label: "Gemini"},
  {key: "copilot", Icon: SiGithubcopilot, label: "GitHub Copilot"},
  {key: "cursor", Icon: CursorIcon, label: "Cursor"},
  {key: "windsurf", Icon: SiWindsurf, label: "Windsurf"},
  {key: "antigravity", Icon: AntigravityIcon, label: "Antigravity"},
];
const SHOWN = 4;
const HIDDEN = AGENTS.length - SHOWN;

const NAMES = AGENTS.map((a) => a.label);
const WORKS_WITH = `Works with ${NAMES.slice(0, -1).join(", ")} and ${
  NAMES[NAMES.length - 1]
}`;

// expand: hovering, focusing or tapping the row spreads it out and shows the
// agents behind "+N", each named on hover; screen readers get the full list.
// Pass expand={false} where the row sits inside a link, which can't hold a
// focusable element: the row then stays a plain picture.
export default function AgentLogos({size = "md", expand = true}) {
  const logos = AGENTS.map(({key, Icon, label}, i) => (
    <span
      key={key}
      className={`kd-logo kd-logo--${key}${
        i >= SHOWN ? " kd-logo--extra" : ""
      }`}
      data-name={expand ? label : undefined}
    >
      <Icon />
    </span>
  ));
  const more = <span className="kd-logo kd-logo--more">+{HIDDEN}</span>;

  if (!expand) {
    return (
      <span className={`kd-logos kd-logos--${size}`} aria-hidden="true">
        {logos.slice(0, SHOWN)}
        {more}
      </span>
    );
  }
  return (
    <span
      className={`kd-logos kd-logos--${size} kd-logos--expand`}
      role="img"
      aria-label={WORKS_WITH}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.currentTarget.blur();
        }
      }}
    >
      {logos.slice(0, SHOWN)}
      {more}
      {logos.slice(SHOWN)}
    </span>
  );
}
