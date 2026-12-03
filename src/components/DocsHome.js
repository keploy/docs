import React, {useState} from "react";
import Link from "@docusaurus/Link";
import {
  LuArrowRight,
  LuCheck,
  LuChevronDown,
  LuChevronUp,
  LuCopy,
  LuLayers,
  LuMousePointerClick,
  LuRepeat,
} from "react-icons/lu";
import AgentLogos from "@site/src/components/AgentLogos";

// The docs home (/docs/): a hero with a prompt to paste into a coding agent,
// then the three products, each opening its quickstart.

export const HOME_PRODUCTS = [
  {
    key: "traffic-replay",
    Icon: LuRepeat,
    name: "Traffic Replay",
    description:
      "Record live traffic from a Kubernetes cluster as tests with mocks, and replay it on every pull request.",
    action: "Kubernetes quickstart",
    href: "/docs/traffic-replay/quickstart/kubernetes/",
  },
  {
    key: "universal-mocker",
    Icon: LuLayers,
    name: "Universal Mocker",
    description:
      "Record the calls your app or test suite makes to databases and APIs, then replay them with those dependencies off.",
    action: "Quickstart: CLI or VS Code",
    href: "/docs/universal-mocker/vscode/",
  },
  {
    key: "ui-testing",
    Icon: LuMousePointerClick,
    name: "UI Testing",
    description:
      "Capture real user sessions in your web app and turn each visit into UI flows you can read and test.",
    action: "Dashboard quickstart",
    href: "/docs/ui-capture/quickstart-dashboard/",
  },
];

const DOCS = "https://keploy.io/docs";

// What the copy button puts on the clipboard. The card renders the same
// steps below, so keep the two in step.
const PROMPT_INTRO = "Help me get set up with Keploy. Do the following:";
const PROMPT_STEPS = [
  `Read the Keploy docs index at ${DOCS}/llms.txt.`,
  "Ask me which product I want, and wait for my answer: Traffic Replay (record live traffic from a Kubernetes cluster and replay it as tests on every pull request), Universal Mocker (record the calls my app or test suite makes to databases and APIs, and replay them with those dependencies off), or UI Testing (capture real user sessions in my web app as UI flows).",
  `Open that product's quickstart and follow it step by step: Traffic Replay ${DOCS}/traffic-replay/quickstart/kubernetes/, Universal Mocker ${DOCS}/universal-mocker/vscode/, UI Testing ${DOCS}/ui-capture/quickstart-agent/.`,
  "Run each command yourself, show me its output, and follow the NEXT block Keploy prints. Stop and ask me before anything that changes my cluster or needs me to sign in.",
  "When the first tests replay, suggest the most relevant next steps.",
];
const PROMPT_TEXT = [
  PROMPT_INTRO,
  "",
  ...PROMPT_STEPS.map((s, i) => `${i + 1}. ${s}`),
].join("\n");

// How the steps read on the page: short, with the links and names marked up.
const PROMPT_VIEW = [
  <>
    Read the Keploy docs index at{" "}
    <span className="kd-prompt__mono">keploy.io/docs/llms.txt</span>.
  </>,
  <>
    Ask me which product I want, and wait for my answer:{" "}
    <strong>Traffic Replay</strong>, <strong>Universal Mocker</strong> or{" "}
    <strong>UI Testing</strong>.
  </>,
  <>
    Open that product&apos;s quickstart and follow it step by step:{" "}
    <Link to="/docs/traffic-replay/quickstart/kubernetes/">Traffic Replay</Link>
    , <Link to="/docs/universal-mocker/vscode/">Universal Mocker</Link> or{" "}
    <Link to="/docs/ui-capture/quickstart-agent/">UI Testing</Link>.
  </>,
  <>
    Run each command yourself, show me its output, and follow the{" "}
    <span className="kd-prompt__mono">NEXT</span> block Keploy prints. Stop and
    ask me before anything that changes my cluster or needs me to sign in.
  </>,
  <>When the first tests replay, suggest the most relevant next steps.</>,
];

function AgentPrompt() {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PROMPT_TEXT);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) {
      // Clipboard blocked: the prompt stays on screen to select by hand.
    }
  };

  return (
    <div className="kd-prompt">
      <div className="kd-prompt__bar">
        <span className="kd-prompt__lead">
          <span className="kd-prompt__tab" aria-current="true">
            Agent prompt
          </span>
          <AgentLogos size="sm" />
        </span>
        <button
          type="button"
          className="kd-prompt__copy"
          onClick={copy}
          aria-label={copied ? "Prompt copied" : "Copy the prompt"}
        >
          {copied ? (
            <LuCheck aria-hidden="true" />
          ) : (
            <LuCopy aria-hidden="true" />
          )}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <div
        id="kd-prompt-body"
        className={"kd-prompt__body" + (open ? " is-open" : "")}
      >
        <p>{PROMPT_INTRO}</p>
        <ol>
          {PROMPT_VIEW.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </div>
      <div className="kd-prompt__more">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="kd-prompt-body"
          onClick={() => setOpen(!open)}
        >
          {open ? (
            <LuChevronUp aria-hidden="true" />
          ) : (
            <LuChevronDown aria-hidden="true" />
          )}
          {open ? "Show less" : "Show more"}
        </button>
      </div>
    </div>
  );
}

export default function DocsHome() {
  return (
    <div className="kd-home">
      <section className="kd-home__hero">
        <div className="kd-home__intro">
          <h1 className="kd-home__title">Keploy Documentation</h1>
          <p className="kd-home__lead">
            Keploy records your app&apos;s real API traffic, including every
            database and service call, and replays it as tests with those
            dependencies mocked. Catch regressions before they ship, without
            writing a test.
          </p>
          <p className="kd-home__hint">
            Start with your coding agent, or pick a product below.
          </p>
        </div>
        <AgentPrompt />
      </section>

      <div className="kd-home__or" role="separator">
        <span>or choose a product</span>
      </div>

      <nav className="kd-home__products" aria-label="Keploy products">
        {HOME_PRODUCTS.map(({key, Icon, name, description, action, href}) => (
          <Link key={key} to={href} className="kd-home__product">
            <span className="kd-home__product-name">
              <Icon aria-hidden="true" />
              {name}
            </span>
            <span className="kd-home__product-desc">{description}</span>
            <span className="kd-home__product-action">
              {action}
              <LuArrowRight aria-hidden="true" />
            </span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
