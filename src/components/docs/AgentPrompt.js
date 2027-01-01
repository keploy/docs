import React, {useContext, useRef, useState} from "react";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import {useLocation} from "@docusaurus/router";
import {LuCheck, LuCircleAlert, LuCopy} from "react-icons/lu";
import AgentLogos from "@site/src/components/AgentLogos";
import {
  joinPrompt,
  newPromptToken,
  promptTokenLine,
} from "@site/src/promptToken";
import {trackPromptCopied} from "@site/src/track";
import DocPathContext from "./DocPathContext";

/*
 * <AgentPrompt>: a compact card that copies a prompt for a coding agent,
 * followed by an "Or set it up manually" divider before the page's own steps.
 * Write the prompt as Markdown between the tags:
 *
 *   <AgentPrompt>
 *
 *   Help me record my service's traffic with Keploy. Then:
 *
 *   1. Run `keploy k8s apps` and ask me which app to record.
 *   2. ...
 *
 *   </AgentPrompt>
 *
 * The prompt is not shown on the page. "Copy prompt" puts it on the clipboard
 * as plain text, numbered lists included, followed by a REFERENCE line with
 * this page's Markdown twin (the same <page>.md the "Copy as Markdown" button
 * uses), so the agent can read the full page. When analytics is on, a line with
 * an onboarding token comes before it (see src/promptToken.js).
 *
 * `placement` is the cta_placement GA4 gets with a copy. Set it when a page has
 * more than one card, so reports can tell them apart.
 *
 * `divider` changes the text under the card; `divider={false}` drops it.
 */

// Plain text of the rendered prompt: paragraphs apart, list items numbered.
export function promptText(root) {
  const blocks = [];
  root.childNodes.forEach((node) => {
    if (node.nodeType !== 1) {
      const t = node.textContent.trim();
      if (t) blocks.push(t);
      return;
    }
    if (node.tagName === "OL" || node.tagName === "UL") {
      const items = [...node.children].map((li, i) => {
        const text = li.innerText.replace(/\s*\n\s*/g, " ").trim();
        return node.tagName === "OL" ? `${i + 1}. ${text}` : `- ${text}`;
      });
      blocks.push(items.join("\n"));
      return;
    }
    const t = node.innerText.trim();
    if (t) blocks.push(t);
  });
  return blocks.join("\n\n");
}

export function AgentPrompt({
  children,
  divider = "Or set it up manually",
  placement = "docs_page_prompt",
}) {
  const bodyRef = useRef(null);
  const timer = useRef(null);
  const {siteConfig} = useDocusaurusContext();
  const {pathname: locationPath} = useLocation();
  const pathname = useContext(DocPathContext) || locationPath;
  const [state, setState] = useState("idle");

  const base = (siteConfig.url || "").replace(/\/$/, "");
  const reference = `${base}${pathname.replace(/\/$/, "")}.md`;

  const copy = async () => {
    const el = bodyRef.current;
    if (!el) return;
    const token = newPromptToken();
    try {
      await navigator.clipboard.writeText(
        joinPrompt(
          promptText(el),
          promptTokenLine(token),
          `REFERENCE ${reference}`
        )
      );
      trackPromptCopied(placement, token);
      setState("copied");
    } catch (e) {
      setState("error");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1800);
  };

  const Icon =
    state === "copied" ? LuCheck : state === "error" ? LuCircleAlert : LuCopy;
  const label =
    state === "copied"
      ? "Copied"
      : state === "error"
      ? "Copy failed"
      : "Copy prompt";

  return (
    <>
      <div className="kd-agent not-prose">
        <div className="kd-agent__head">
          <div className="kd-agent__lead">
            <div className="kd-agent__titlerow">
              <span className="kd-agent__title">Agent prompt</span>
              <AgentLogos size="sm" />
            </div>
            <p className="kd-agent__desc">
              Copy this page as a prompt and hand it to your coding agent.
            </p>
          </div>
          <button
            type="button"
            className={"kd-agent__copy is-" + state}
            onClick={copy}
          >
            <Icon aria-hidden="true" />
            {label}
          </button>
        </div>
        <div
          ref={bodyRef}
          className="kd-agent__body kd-agent__prompt"
          aria-hidden="true"
        >
          {children}
        </div>
      </div>
      {divider ? (
        <div className="kd-agent-or" role="separator">
          <span>{divider}</span>
        </div>
      ) : null}
    </>
  );
}
