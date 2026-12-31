import React, {useState} from "react";
import Link from "@docusaurus/Link";
import {
  LuArrowRight,
  LuCheck,
  LuChevronDown,
  LuChevronUp,
  LuClock,
  LuCopy,
  LuLayers,
  LuMousePointerClick,
  LuRepeat,
  LuWrench,
} from "react-icons/lu";
import AgentLogos from "@site/src/components/AgentLogos";

// The docs home (/docs/): a hero with a prompt to paste into a coding agent,
// then the three products, each opening its quickstart. Each card opens with
// the reader's situation, so they can tell which product is theirs, then says
// what Keploy does about it.

export const HOME_PRODUCTS = [
  {
    key: "traffic-replay",
    Icon: LuRepeat,
    name: "Traffic Replay",
    description:
      "Your services run on Kubernetes and you need API tests. Keploy captures live traffic from your cluster, replays it on every pull request, and keeps the tests up to date as your services change.",
    action: "Kubernetes quickstart",
    href: "/docs/traffic-replay/quickstart/kubernetes/",
    time: "About 15 min",
    needs: "kubectl, helm 3.8+",
  },
  {
    key: "universal-mocker",
    Icon: LuLayers,
    name: "Universal Mocker",
    description:
      "You already have tests and want them to run without a real database or other services. Keploy records those calls once and replays them for your tests, locally or in CI.",
    action: "CLI quickstart",
    href: "/docs/server/install/",
    time: "About 5 min",
  },
  {
    key: "ui-testing",
    Icon: LuMousePointerClick,
    name: "UI Testing",
    description:
      "You want to test your web app the way real users use it. Keploy records their visits in the browser and turns the most common journeys into Playwright tests.",
    action: "Console quickstart",
    href: "/docs/ui-capture/quickstart-dashboard/",
    time: "About 10 min",
    needs: "Node.js 22.22+",
  },
];

const DOCS = "https://keploy.io/docs";

// What the copy button puts on the clipboard. The card renders the same
// steps below, so keep the two in step.
const PROMPT_INTRO = "Help me use Keploy, from setup onward. Do the following:";
const PROMPT_STEPS = [
  `Read the Keploy docs index at ${DOCS}/llms.txt. It lists every page. Use it for the whole task: open the page that covers each step or question instead of guessing. Every page also has a Markdown copy: replace the final / of its address with .md (for example ${DOCS}/traffic-replay/overview/ becomes ${DOCS}/traffic-replay/overview.md), and ${DOCS}/llms-full.txt has all the docs in one file.`,
  "Ask me which product I want, and wait for my answer: Traffic Replay (I want a complete regression suite built from the real traffic of my Kubernetes cluster, without writing tests), Universal Mocker (I already have tests and want them to run without their databases and APIs), or UI Testing (I want UI tests built from what real users do in my web app).",
  `Start with that product's quickstart and follow it step by step: Traffic Replay ${DOCS}/traffic-replay/quickstart/kubernetes/, Universal Mocker ${DOCS}/server/install/, UI Testing ${DOCS}/ui-capture/quickstart-agent/ (the quickstart written for coding agents).`,
  "Run each command yourself, show me its output, and follow the NEXT block Keploy prints. Stop and ask me before anything that changes my cluster or needs me to sign in.",
  "When the first tests replay, keep going: find that product's guides in the docs index and take me through the next ones, such as running the tests in CI and reviewing what changed.",
  "Answer any question I ask about Keploy from the docs, and tell me which page the answer came from.",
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
    <span className="kd-prompt__mono">keploy.io/docs/llms.txt</span>, and use it
    for the whole task: open the page that covers each step or question.
  </>,
  <>
    Ask me which product I want, and wait for my answer:{" "}
    <strong>Traffic Replay</strong>, <strong>Universal Mocker</strong> or{" "}
    <strong>UI Testing</strong>.
  </>,
  <>
    Start with that product&apos;s quickstart and follow it step by step:{" "}
    <Link to="/docs/traffic-replay/quickstart/kubernetes/">Traffic Replay</Link>
    , <Link to="/docs/server/install/">Universal Mocker</Link> or{" "}
    <Link to="/docs/ui-capture/quickstart-agent/">UI Testing</Link>.
  </>,
  <>
    Run each command yourself, show me its output, and follow the{" "}
    <span className="kd-prompt__mono">NEXT</span> block Keploy prints. Stop and
    ask me before anything that changes my cluster or needs me to sign in.
  </>,
  <>
    When the first tests replay, keep going: take me through that product&apos;s
    next guides, such as running the tests in CI and reviewing what changed.
  </>,
  <>
    Answer any question I ask about Keploy from the docs, and tell me which page
    the answer came from.
  </>,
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
            <strong className="kd-home__hook">
              Catch regressions before they ship.
            </strong>{" "}
            Keploy records the API traffic your app serves, the database queries
            and downstream calls it makes, and what users do in the browser.
            Replay those recordings on your machine, or in CI on every pull
            request, to spot breaking changes, without needing a database or
            downstream services, or writing any test or mock code.
          </p>
          <p className="kd-home__hint">
            Explore the docs with your coding agent, or pick a product below to
            get started.
          </p>
        </div>
        <AgentPrompt />
      </section>

      <nav className="kd-home__products" aria-label="Keploy products">
        {HOME_PRODUCTS.map(
          ({key, Icon, name, description, time, needs, action, href}) => (
            <Link key={key} to={href} className="kd-home__product">
              <span className="kd-home__product-name">
                <Icon aria-hidden="true" />
                {name}
              </span>
              <span className="kd-home__product-desc">{description}</span>
              <span className="kd-home__product-meta">
                <span className="kd-home__product-tag">
                  <LuClock aria-hidden="true" />
                  {time}
                </span>
                {needs && (
                  <span className="kd-home__product-tag">
                    <LuWrench aria-hidden="true" />
                    {needs}
                  </span>
                )}
              </span>
              <span className="kd-home__product-action">
                {action}
                <LuArrowRight aria-hidden="true" />
              </span>
            </Link>
          )
        )}
      </nav>
      <p className="kd-home__more">
        Looking for definitions? See <Link to="/docs/concepts/">Concepts</Link>.
      </p>
    </div>
  );
}
