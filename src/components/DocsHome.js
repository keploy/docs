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
import {
  joinPrompt,
  newPromptToken,
  promptTokenLine,
} from "@site/src/promptToken";
import {trackPromptCopied} from "@site/src/track";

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

// What the copy button puts on the clipboard (buildPrompt joins these
// sections). The card shows PROMPT_VIEW, a short version of the same steps, so
// keep the two in step.
const PROMPT_INTRO =
  "Set up Keploy for me. Take me from here to a first successful Keploy run with as few steps and questions as possible. Keep going on your own: don't ask what you can find out, and when something truly needs me (a sign-in, an approval), tell me exactly what to do, wait, then continue from that same step.";

const PROMPT_DOCS = `Read the Keploy docs index at ${DOCS}/llms.txt and use it for the whole task: open the page that covers each step or question instead of guessing. Every page has a Markdown copy at its address with the final / replaced by .md (for example ${DOCS}/traffic-replay/overview.md).`;

const PROMPT_PICK = `## 1. Look, then pick
Inspect the current directory (language, framework, start and test commands, databases, queues or external APIs it calls, any frontend, and whether it runs on Kubernetes: manifests or a Helm chart, and a cluster \`kubectl\` can reach where it's deployed; a cluster alone, without manifests in this repo, doesn't count) and run \`keploy --version\`. Then work out which product fits best:

- Tests exist and they hit a database, queue or external API: Universal Mocker. Record those calls once, then the tests run with no infrastructure. Use --local so the recordings stay in this repo. ${DOCS}/universal-mocker/overview/
- This repo has Kubernetes manifests or a Helm chart, and the service is deployed on a cluster I can reach: Traffic Replay on the cluster. Record its live traffic there and replay it, without running the app locally. ${DOCS}/traffic-replay/quickstart/kubernetes/
- API or backend, no usable tests: Traffic Replay. Record real API traffic as tests plus dependency mocks, then replay. ${DOCS}/traffic-replay/quickstart/local/
- Frontend web app: UI Testing. Record real browser journeys on this machine with \`keploy ui explore\` or \`keploy ui record\`, then replay them as Playwright tests with \`keploy ui run --bundle\`. ${DOCS}/ui-capture/cli/
- No project: Traffic Replay on the official URL shortener sample (Echo + SQL), ${DOCS}/quickstart/samples-echo/ (clone it yourself; if Go or Docker is missing, use the official sample that fits what is installed).

Then ask me one question before installing or changing anything: list Universal Mocker, Traffic Replay and UI Testing (and the URL shortener sample (Echo + SQL) if there is no project) as options, one line each on what I'd get with this project, and mark the best fit "(Recommended)" with one sentence on why. Count every part of the repo: an API with tests fits Universal Mocker, a frontend fits UI Testing with or without tests, and a repo with manifests on a reachable cluster fits Traffic Replay on Kubernetes. Ask it with your multiple-choice question tool if you have one (in Claude Code, AskUserQuestion), with the recommended option first, so I can pick it with the arrow keys; otherwise as a numbered list, and say I can reply with the number. Start right away with my answer; if I just say "go", use the recommended one.`;

const PROMPT_RUN = `## 2. Run it
Read the linked doc for that product and follow it; it beats memory for commands and flags. Install Keploy if missing (official script https://keploy.io/install.sh; it puts the binary in ~/.keploy/bin, so add that to PATH instead of searching for it), then sign me in (section 3) before anything else. Start what the app needs. For my own project, reuse what's already running (only start a database in Docker if nothing is serving it; check the port first). For the URL shortener sample, run its own database the way its quickstart says, even if I already run one, so nothing of mine is touched. Record, generate the traffic yourself (call the local endpoints, run the tests, or drive the browser), replay, fix setup problems as they come up, and stop anything you started once the replay is done.`;

const PROMPT_SIGNIN = `## 3. Sign in, on every path
Do this right after installing Keploy, before recording, even on paths that work without an account (Universal Mocker --local, UI Testing's local commands). Check for an existing session first. If there is none:
1. Run \`keploy login --no-wait --json\` once and read its full output. Never run plain \`keploy login\`: its code stays in command output I may not see.
2. Show me the link and the code in your own message, on separate lines with the code in bold, exactly as the output's \`ask\` field gives them: "Open https://app.keploy.io/activate and enter **<code>**. Only approve a request you started. I'll carry on by myself as soon as you approve; no need to reply."
3. Do not end your turn or wait for my reply. Right after that message, run \`keploy login --finish --json\`: it waits up to 70 seconds for my approval. If it is still pending, run it again, and keep going until it reports I'm signed in or the code expires (30 minutes). If it expires, make a new code and show it the same way. If I say "done" at any point, run it again straight away.
4. Once I'm signed in, say so in one line and carry on from where you stopped.
Never invent a code or ask me to paste it back. This one sign-in covers every product: don't set up the Keploy MCP server during setup.`;

const PROMPT_RULES = `## Ask first before you
Stop services I'm running, create tables or write data in a database I already run, change my Kubernetes cluster (installing into it, or changing its nodes), delete files or existing Keploy recordings, commit or push, or send your own test requests to a server that isn't on this machine (the app's normal calls to its own APIs while you record are fine). Change app code only where the quickstart requires it (such as the UI SDK init), and tell me what you changed.

## When done
Give me a short summary that helps me understand what Keploy did for me, in product terms:
- What Keploy now does for this project, in one sentence (for example: it turned real API calls into tests and saved the database calls as mocks, so the tests run without a database).
- What it recorded: how many tests and mocks, from which endpoints, test commands or user journeys, and where they are saved.
- What the replay proved: the result as Keploy reports it for the whole run, with its exit code (if the run failed with no failed tests, say why, for example an empty test set), and what that means for me (for example, the app behaves the same with its dependencies switched off).
- What you installed or changed on my machine and in the project.
- How I run it again myself (one command), and the one next step that gets the most out of this product (for example, running it in CI on every pull request).
- The other Keploy products, one line each on what they would add for this project (Traffic Replay, Universal Mocker, UI Testing, minus the one we used), so I know what else I can try.
End with this line, with your own name as the editor (claude-code, cursor, codex and so on): "Optional: connect Keploy to your coding agent so you can ask me about your tests, flows and reports. Run keploy mcp-install --editor <editor>." In Claude Code, add: "Then /mcp, keploy, Authenticate."`;

const buildPrompt = (token) =>
  joinPrompt(
    PROMPT_INTRO,
    promptTokenLine(token),
    PROMPT_DOCS,
    PROMPT_PICK,
    PROMPT_RUN,
    PROMPT_SIGNIN,
    PROMPT_RULES
  );

// How the steps read on the page: short, with the links and names marked up.
const PROMPT_VIEW = [
  <>
    Read the Keploy docs index at{" "}
    <span className="kd-prompt__mono">keploy.io/docs/llms.txt</span>, and use it
    for the whole task: open the page that covers each step or question.
  </>,
  <>
    Look at my project, then ask me which product to use, with the best fit
    marked Recommended: <strong>Universal Mocker</strong> for my tests,{" "}
    <strong>Traffic Replay</strong> for an API (on my machine or my Kubernetes
    cluster), or <strong>UI Testing</strong> for a frontend.
  </>,
  <>
    No project yet? Start me on the{" "}
    <Link to="/docs/quickstart/samples-echo/">URL shortener</Link> sample (Echo
    + SQL), and clone it for me.
  </>,
  <>
    Follow that product&apos;s quickstart step by step:{" "}
    <Link to="/docs/universal-mocker/overview/">Universal Mocker</Link>,{" "}
    <Link to="/docs/traffic-replay/quickstart/local/">Traffic Replay</Link> or{" "}
    <Link to="/docs/ui-capture/cli/">UI Testing</Link>.
  </>,
  <>
    Install Keploy, record and replay, running every command yourself. Keep
    going on your own, and reuse what&apos;s already running.
  </>,
  <>
    Sign me in to Keploy once, right after installing: show me the code from{" "}
    <span className="kd-prompt__mono">keploy login</span>, and carry on by
    yourself as soon as I approve it.
  </>,
  <>
    Ask me before stopping my services, deleting files or committing. When the
    first tests replay, tell me what ran and the one next step.
  </>,
  <>
    Send Keploy the random setup ID in the copied prompt, so it can see where
    setups get stuck. It&apos;s left out when analytics cookies are off.
  </>,
];

function AgentPrompt() {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);

  const copy = async () => {
    const token = newPromptToken();
    try {
      await navigator.clipboard.writeText(buildPrompt(token));
      trackPromptCopied("docs_home_hero", token);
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
        <p>
          Set up Keploy for me, from the first look at my project to a passing
          replay. Do the following:
        </p>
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
    </div>
  );
}
