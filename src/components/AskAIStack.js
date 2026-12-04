import React, {useEffect, useRef, useState} from "react";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import useBaseUrl from "@docusaurus/useBaseUrl";
import {LuCheck, LuCopy} from "react-icons/lu";
import {SiClaude, SiGoogle, SiOpenai, SiPerplexity} from "react-icons/si";

/*
 * The stacked icons in the actions row under a page's title. Each AI icon
 * opens that chat in a new tab with a prompt to explain this page (read from
 * its Markdown twin). The Keploy icon copies the command that adds Keploy's
 * skills and MCP server to every coding agent on the machine.
 *
 * Grok's ?q= parameter is not documented, so its icon also copies the prompt,
 * for the reader to paste if the chat opens empty. Gemini and Microsoft
 * Copilot have no dependable prompt parameter, so they are not listed.
 *
 * Order: the chats, then the Keploy command, then the plain copy button last.
 */

// From running-keploy/use-with-ai-agents.md.
const KEPLOY_SETUP_COMMAND = "keploy mcp-install --all && keploy skill install";

// react-icons has no Grok mark in the installed version.
function GrokIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="currentColor"
      {...props}
    >
      <path d="M9.27 15.29l7.978-5.897c.391-.29.95-.177 1.137.272.98 2.369.542 5.215-1.41 7.169-1.951 1.954-4.667 2.382-7.149 1.406l-2.711 1.257c3.889 2.661 8.611 2.003 11.562-.953 2.341-2.344 3.066-5.539 2.388-8.42l.006.007c-.983-4.232.242-5.924 2.75-9.383.06-.082.12-.164.179-.248l-3.301 3.305v-.01L9.267 15.292M7.623 16.723c-2.792-2.67-2.31-6.801.071-9.184 1.761-1.763 4.647-2.483 7.166-1.425l2.705-1.25a7.808 7.808 0 00-1.829-1A8.975 8.975 0 005.984 5.83c-2.533 2.536-3.33 6.436-1.962 9.764 1.022 2.487-.653 4.246-2.34 6.022-.599.63-1.199 1.259-1.682 1.925l7.62-6.815" />
    </svg>
  );
}

const CHATS = [
  {
    key: "claude",
    name: "Claude",
    Icon: SiClaude,
    url: (q) => `https://claude.ai/new?q=${q}`,
  },
  {
    key: "chatgpt",
    name: "ChatGPT",
    Icon: SiOpenai,
    url: (q) => `https://chatgpt.com/?q=${q}`,
  },
  {
    key: "grok",
    name: "Grok",
    Icon: GrokIcon,
    url: (q) => `https://grok.com/?q=${q}`,
    alsoCopy: true,
  },
  {
    key: "perplexity",
    name: "Perplexity",
    Icon: SiPerplexity,
    url: (q) => `https://www.perplexity.ai/search/new?q=${q}`,
  },
  {
    key: "google",
    name: "Google AI Mode",
    Icon: SiGoogle,
    url: (q) => `https://www.google.com/search?udm=50&q=${q}`,
  },
];

export default function AskAIStack({mdUrl}) {
  const {siteConfig} = useDocusaurusContext();
  const keployLogo = useBaseUrl("/img/favicon.webp");
  const [copied, setCopied] = useState(null);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const base = (siteConfig.url || "").replace(/\/$/, "");
  const pageMd = /^https?:\/\//.test(mdUrl) ? mdUrl : `${base}${mdUrl}`;
  const prompt =
    "I'm reading the Keploy docs. Read this page, explain it to me in simple " +
    `terms, then answer my questions about it: ${pageMd}`;
  const q = encodeURIComponent(prompt);
  // For a coding agent or CLI tool, which works in the reader's project.
  const agentPrompt =
    "I'm reading the Keploy docs. Read this page, explain it to me in simple " +
    `terms, then help me follow it in this project: ${pageMd}`;

  const copy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(null), 1800);
    } catch (e) {
      // Clipboard blocked: the link still opens.
    }
  };

  return (
    <span className="kd-ask" role="group" aria-label="Ask AI about this page">
      {CHATS.map(({key, name, Icon, url, alsoCopy}) => (
        <a
          key={key}
          className={
            `kd-ask__item kd-ask__item--${key}` +
            (copied === key ? " is-copied" : "")
          }
          href={url(q)}
          target="_blank"
          rel="noopener noreferrer nofollow"
          aria-label={`Ask ${name} about this page (opens in a new tab)`}
          onClick={alsoCopy ? () => copy(prompt, key) : undefined}
        >
          <Icon aria-hidden="true" />
          <span className="kd-ask__tip" aria-hidden="true">
            {copied === key
              ? "Prompt copied too"
              : `Ask ${name} about this page`}
          </span>
        </a>
      ))}
      <button
        type="button"
        className={
          "kd-ask__item kd-ask__item--keploy" +
          (copied === "keploy" ? " is-copied" : "")
        }
        aria-label={`Copy the command that adds Keploy to your coding agent: ${KEPLOY_SETUP_COMMAND}`}
        onClick={() => copy(KEPLOY_SETUP_COMMAND, "keploy")}
      >
        <img src={keployLogo} alt="" width="12" height="14" />
        <span className="kd-ask__tip kd-ask__tip--wide" aria-hidden="true">
          {copied === "keploy" ? (
            "Copied: run it in your terminal"
          ) : (
            <>
              <span className="kd-ask__tiptitle">
                Add Keploy to your coding agent
              </span>
              <code>{KEPLOY_SETUP_COMMAND}</code>
              <span className="kd-ask__tipsub">Click to copy</span>
            </>
          )}
        </span>
      </button>
      <button
        type="button"
        className={
          "kd-ask__item kd-ask__item--copy" +
          (copied === "copy" ? " is-copied" : "")
        }
        aria-label="Copy a prompt about this page for your coding agent"
        onClick={() => copy(agentPrompt, "copy")}
      >
        {copied === "copy" ? (
          <LuCheck aria-hidden="true" />
        ) : (
          <LuCopy aria-hidden="true" />
        )}
        <span className="kd-ask__tip" aria-hidden="true">
          {copied === "copy"
            ? "Copied: paste it into your agent"
            : "Copy a prompt for your coding agent"}
        </span>
      </button>
      <span className="kd-ask__status" role="status" aria-live="polite">
        {copied === "keploy" ? "Command copied" : copied ? "Prompt copied" : ""}
      </span>
    </span>
  );
}
