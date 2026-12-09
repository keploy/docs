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
// then the three products, each opening its quickstart. Each card says who the
// product is for ("Pick this if"), then what Keploy does for them.

export const HOME_PRODUCTS = [
  {
    key: "traffic-replay",
    Icon: LuRepeat,
    name: "Traffic Replay",
    description:
      "Pick this if you want a complete regression suite built from real traffic, without writing tests. Keploy records your Kubernetes cluster and replays that traffic on every pull request.",
    action: "Kubernetes quickstart",
    href: "/docs/traffic-replay/quickstart/kubernetes/",
  },
  {
    key: "universal-mocker",
    Icon: LuLayers,
    name: "Universal Mocker",
    description:
      "Pick this if you already have tests and want them to run without their databases and APIs. Keploy records those calls once and answers them from mocks after that.",
    action: "CLI quickstart",
    href: "/docs/server/install/",
  },
  {
    key: "ui-testing",
    Icon: LuMousePointerClick,
    name: "UI Testing",
    description:
      "Pick this if you want UI tests built from what real users do in your web app. Keploy records their visits in the browser and replays the most common journeys as Playwright tests.",
    action: "Console quickstart",
    href: "/docs/ui-capture/quickstart-dashboard/",
  },
];

// "What do you want to test?": one card per job, below the product cards.
// Each names the reader's situation, what it takes (from each quickstart's
// own summary) and the product that fits it.
const HOME_JOBS = [
  {
    job: "My tests call a database or an API",
    product: "Universal Mocker",
    meta: ["No account"],
    href: "/docs/server/install/",
  },
  {
    job: "My API runs locally and has no tests",
    product: "Record a running app",
    meta: ["Free account"],
    href: "/docs/server/install/?interface=app",
  },
  {
    job: "My services run on Kubernetes",
    product: "Traffic Replay",
    meta: ["15 min", "kubectl, helm 3.8+"],
    href: "/docs/traffic-replay/quickstart/kubernetes/",
  },
  {
    job: "My web app has real users",
    product: "UI Testing",
    meta: ["10 min", "Node.js 22.22+"],
    href: "/docs/ui-capture/quickstart-dashboard/",
  },
];

function JobRows() {
  return (
    <section className="kd-home__jobs" aria-labelledby="kd-home-jobs-title">
      <div className="kd-home__or" role="presentation">
        <h2 id="kd-home-jobs-title" className="kd-home__jobs-title">
          Or start from what you want to test
        </h2>
      </div>
      <nav
        className="kd-home__job-cards"
        aria-label="Start from what you want to test"
      >
        {HOME_JOBS.map(({job, product, meta, href}) => (
          <Link key={href} to={href} className="kd-home__job-card">
            <span className="kd-home__job-text">{job}</span>
            <span className="kd-home__job-meta-row">
              {meta.map((m) => (
                <span key={m} className="kd-home__job-meta">
                  {m}
                </span>
              ))}
            </span>
            <span className="kd-home__product-action">
              {product}
              <LuArrowRight aria-hidden="true" />
            </span>
          </Link>
        ))}
      </nav>
    </section>
  );
}

const DOCS = "https://keploy.io/docs";

// What the copy button puts on the clipboard. The card renders the same
// steps below, so keep the two in step.
const PROMPT_INTRO = "Help me use Keploy, from setup onward. Do the following:";
const PROMPT_STEPS = [
  `Read the Keploy docs index at ${DOCS}/llms.txt. It lists every page. Use it for the whole task: open the page that covers each step or question instead of guessing. Every page also has a Markdown copy: replace the final / of its address with .md (for example ${DOCS}/traffic-replay/overview/ becomes ${DOCS}/traffic-replay/overview.md), and ${DOCS}/llms-full.txt has all the docs in one file.`,
  "Ask me which product I want, and wait for my answer: Traffic Replay (I want a complete regression suite built from the real traffic of my Kubernetes cluster, without writing tests), Universal Mocker (I already have tests and want them to run without their databases and APIs), or UI Testing (I want UI tests built from what real users do in my web app).",
  `Start with that product's quickstart and follow it step by step: Traffic Replay ${DOCS}/traffic-replay/quickstart/kubernetes/, Universal Mocker ${DOCS}/server/install/, UI Testing ${DOCS}/ui-capture/quickstart-agent/ (the quickstart written for coding agents).`,
  "Run each command yourself, show me its output, and follow the NEXT block Keploy prints. Prefix each `keploy` command you run with KEPLOY_ENTRY=docs_home (for example, `KEPLOY_ENTRY=docs_home keploy ...`, never inside `-c`) so Keploy knows which docs page you started from; NEVER export it for the whole shell or write, save, or persist it into files, scripts, `.env` files, or CI configs. Stop and ask me before anything that changes my cluster or needs me to sign in.",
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
    <span className="kd-prompt__mono">NEXT</span> block Keploy prints. Prefix
    each <span className="kd-prompt__mono">keploy</span> command you run with{" "}
    <span className="kd-prompt__mono">KEPLOY_ENTRY=docs_home</span> (never
    inside <span className="kd-prompt__mono">-c</span>) so Keploy knows which
    docs page you started from; NEVER export it for the whole shell or write,
    save, or persist it into files. Stop and ask me before anything that changes
    my cluster or needs me to sign in.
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
            Keploy records your app&apos;s real API traffic, including every
            database and service call, and turns it into tests with those
            dependencies mocked. The tests run on every pull request and Keploy
            shows what changed, so you catch a regression before it ships,
            without writing a test.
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

      <JobRows />
    </div>
  );
}
