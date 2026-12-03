import React from "react";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import {
  FaRocket,
  FaMagic,
  FaRetweet,
  FaLaptopCode,
  FaLayerGroup,
  FaMousePointer,
  FaDocker,
} from "react-icons/fa";
import {SiKubernetes} from "react-icons/si";
import {preferDocker} from "./RunWherePicker";

// The entry points rendered below, in display order. Exported so the docs
// home can emit them as an ItemList off the same data the links are built
// from -- a hand-copied list in the JSON-LD would quietly rot the first time
// one of these paths moves.
//
// Order matters: Record and Replay comes first and is the largest card,
// because it is where most docs visitors are headed. AI test generation
// sits last, as a follow-on once a user has recorded tests.
export const GET_STARTED_PATHS = [
  {
    name: "Record and replay on your machine",
    description:
      "Linux, macOS or Windows: install the CLI, record your app, replay it as tests",
    href: "/docs/server/install/",
  },
  {
    name: "Record and replay with Docker",
    description: "Run Keploy as a container next to your app",
    href: "/docs/server/install/#install",
  },
  {
    name: "Record and replay on Kubernetes",
    description: "Record live traffic from your cluster with the K8s Proxy",
    href: "/docs/quickstart/k8s-proxy-overview/",
  },
  {
    name: "Mock the dependencies of the tests you already have",
    description:
      "Universal Mocker: record your tests' database, queue and API calls once, then replay them offline",
    href: "/docs/universal-mocker/overview/",
  },
  {
    name: "Record real user flows in your web app",
    description:
      "UI Testing (Beta): add the capture SDK, then read each visit as UI flows in the Keploy dashboard",
    href: "/docs/ui-capture/quickstart-dashboard/",
  },
  {
    name: "Generate API tests from OpenAPI, Postman or cURL",
    description:
      "Connect resources in Keploy Console and generate validated suites",
    href: "/docs/running-keploy/generate-api-tests-using-ai/",
  },
  {
    name: "Record API tests with the Chrome extension",
    description: "Turn browser actions into API test flows",
    href: "/docs/running-keploy/api-testing-chrome-extension/",
  },
];

const [
  RR_LOCAL,
  RR_DOCKER,
  RR_K8S,
  UNIVERSAL_MOCKER,
  UI_CAPTURE,
  AI_GENERATE,
  CHROME_EXTENSION,
] = GET_STARTED_PATHS;

// Tailwind needs full class names in the source, so each colour is spelled out.
const TONES = {
  purple: {
    option:
      "hover:border-purple-300 hover:bg-purple-50/50 dark:hover:border-purple-500/50 dark:hover:bg-purple-900/10",
    icon: "bg-purple-100 text-purple-700 group-hover/option:text-purple-800 dark:bg-purple-900/30 dark:text-purple-200",
    arrow: "group-hover/option:text-purple-500",
  },
  emerald: {
    option:
      "hover:border-emerald-300 hover:bg-emerald-50/50 dark:hover:border-emerald-500/50 dark:hover:bg-emerald-900/10",
    icon: "bg-emerald-100 text-emerald-700 group-hover/option:text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200",
    arrow: "group-hover/option:text-emerald-500",
  },
  sky: {
    option:
      "hover:border-sky-300 hover:bg-sky-50/50 dark:hover:border-sky-500/50 dark:hover:bg-sky-900/10",
    icon: "bg-sky-100 text-sky-700 group-hover/option:text-sky-800 dark:bg-sky-900/30 dark:text-sky-200",
    arrow: "group-hover/option:text-sky-500",
  },
  orange: {
    option:
      "hover:border-orange-300 hover:bg-orange-50/50 dark:hover:border-orange-500/50 dark:hover:bg-orange-900/10",
    icon: "bg-orange-100 text-orange-700 group-hover/option:text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
    arrow: "group-hover/option:text-orange-500",
  },
};

function PathOption({path, icon: Icon, tone, onClick, compact = false}) {
  const t = TONES[tone];
  return (
    <Link
      to={useBaseUrl(path.href)}
      onClick={onClick}
      className={`group/option flex ${
        compact ? "" : "min-h-[92px]"
      } items-start justify-between gap-3 rounded-xl border border-gray-200 bg-white/50 p-3 transition-all duration-200 hover:no-underline dark:border-gray-600 dark:bg-gray-800/50 ${
        t.option
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg transition-colors ${t.icon}`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h4 className="mb-0.5 text-sm font-semibold text-gray-900 dark:text-white">
            {path.name}
          </h4>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {path.description}
          </p>
        </div>
      </div>
      <span
        className={`mt-1 text-gray-400 transition-colors dark:text-gray-500 ${t.arrow}`}
      >
        →
      </span>
    </Link>
  );
}

const Check = ({children}) => (
  <li className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400">
      ✓
    </span>
    {children}
  </li>
);

export const GetStartedPaths = () => {
  return (
    <section className="mb-12">
      {/* Section Header. No pill above the heading: on the old home page the
          "Get started" pill drew clicks as if it were a button. */}
      <div className="mb-8 text-center">
        <h2 className="mb-3 text-3xl font-bold tracking-tight md:text-4xl">
          What do you want to test?
        </h2>
        <p className="mx-auto max-w-2xl text-gray-600 dark:text-gray-400">
          Pick one to start. Most people start with Record and Replay: record
          your app&apos;s API calls once, then replay them as tests.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Record & Replay: the main path, full width */}
        <div className="group relative overflow-hidden rounded-2xl border border-gray-200 bg-gradient-to-br from-white to-purple-50/50 p-6 shadow-sm transition-all duration-300 hover:shadow-lg hover:shadow-purple-100/50 dark:border-gray-700 dark:from-gray-800 dark:to-purple-950/20 dark:hover:shadow-purple-900/20 md:col-span-2">
          <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br from-purple-400/20 to-purple-600/10 blur-2xl transition-transform duration-500 group-hover:scale-150"></div>

          <div className="relative flex flex-col gap-6 md:flex-row">
            <div className="md:flex-1">
              <div className="mb-4 inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 p-3 text-white shadow-lg shadow-purple-500/25">
                <FaRetweet className="h-6 w-6" />
              </div>
              <div className="mb-2 flex items-center gap-2">
                <span className="rounded-md bg-purple-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-purple-800 dark:bg-purple-900/40 dark:text-purple-200">
                  Traffic-based Record &amp; Replay
                </span>
              </div>
              <h3 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">
                Record &amp; Replay API Traffic
              </h3>
              <p className="mb-4 text-sm text-gray-600 dark:text-gray-400">
                Record real API calls and the calls your app makes to its
                database and other services, then replay them as tests with
                those dependencies mocked. No code changes.
              </p>
              <ul className="mb-0 space-y-2">
                <Check>Tests and mocks from real traffic</Check>
                <Check>Deterministic replays, no database needed</Check>
                <Check>Runs the same locally and in CI</Check>
              </ul>
            </div>

            <div className="md:flex-1">
              <p className="mb-3 text-sm font-semibold text-gray-900 dark:text-white">
                Where does your app run?
              </p>
              <div className="space-y-3">
                <PathOption
                  path={RR_LOCAL}
                  icon={FaLaptopCode}
                  tone="purple"
                  compact
                />
                <PathOption
                  path={RR_DOCKER}
                  icon={FaDocker}
                  tone="purple"
                  onClick={preferDocker}
                  compact
                />
                <PathOption
                  path={RR_K8S}
                  icon={SiKubernetes}
                  tone="purple"
                  compact
                />
              </div>
            </div>
          </div>
        </div>

        {/* Universal Mocker */}
        <div className="group relative h-full overflow-hidden rounded-2xl border border-gray-200 bg-gradient-to-br from-white to-emerald-50/50 p-6 shadow-sm transition-all duration-300 hover:shadow-lg hover:shadow-emerald-100/50 dark:border-gray-700 dark:from-gray-800 dark:to-emerald-950/20 dark:hover:shadow-emerald-900/20">
          <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br from-emerald-400/20 to-emerald-600/10 blur-2xl transition-transform duration-500 group-hover:scale-150"></div>
          <div className="relative flex h-full flex-col">
            <div className="mb-4 inline-flex w-fit items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 p-3 text-white shadow-lg shadow-emerald-500/25">
              <FaLayerGroup className="h-6 w-6" />
            </div>
            <div className="mb-2 flex items-center gap-2">
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">
                Mocking · Universal Mocker
              </span>
            </div>
            <h3 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">
              Run Your Own Tests Without Their Dependencies
            </h3>
            <p className="mb-4 text-sm text-gray-600 dark:text-gray-400">
              Wrap go test, pytest, Jest, JUnit or Playwright with keploy mock.
              No mock code to write, and no test to change.
            </p>
            <div className="mt-auto">
              <PathOption
                path={UNIVERSAL_MOCKER}
                icon={FaLayerGroup}
                tone="emerald"
              />
            </div>
          </div>
        </div>

        {/* UI Testing */}
        <div className="group relative h-full overflow-hidden rounded-2xl border border-gray-200 bg-gradient-to-br from-white to-sky-50/50 p-6 shadow-sm transition-all duration-300 hover:shadow-lg hover:shadow-sky-100/50 dark:border-gray-700 dark:from-gray-800 dark:to-sky-950/20 dark:hover:shadow-sky-900/20">
          <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br from-sky-400/20 to-sky-600/10 blur-2xl transition-transform duration-500 group-hover:scale-150"></div>
          <div className="relative flex h-full flex-col">
            <div className="mb-4 inline-flex w-fit items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-sky-700 p-3 text-white shadow-lg shadow-sky-500/25">
              <FaMousePointer className="h-6 w-6" />
            </div>
            <div className="mb-2 flex items-center gap-2">
              <span className="rounded-md bg-sky-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-sky-800 dark:bg-sky-900/40 dark:text-sky-200">
                UI Testing
              </span>
              <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-700 dark:bg-orange-900/30 dark:text-orange-300">
                Beta
              </span>
            </div>
            <h3 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">
              Capture Real User Flows From Your Web App
            </h3>
            <p className="mb-4 text-sm text-gray-600 dark:text-gray-400">
              A browser SDK records each visit and masks personal data before it
              leaves the browser. Read every visit as flows in the dashboard,
              over the API, or from an AI agent.
            </p>
            <div className="mt-auto">
              <PathOption path={UI_CAPTURE} icon={FaMousePointer} tone="sky" />
            </div>
          </div>
        </div>

        {/* AI test generation: a follow-on, kept compact */}
        <div className="rounded-2xl border border-gray-200 bg-white/60 p-5 dark:border-gray-700 dark:bg-gray-800/40 md:col-span-2">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="md:w-1/3">
              <div className="mb-1 flex items-center gap-2">
                <FaMagic className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                <span className="text-xs font-semibold uppercase tracking-wider text-orange-700 dark:text-orange-300">
                  API Testing (AI)
                </span>
              </div>
              <p className="mb-0 text-sm text-gray-600 dark:text-gray-400">
                Already recording tests? Generate more from an API spec or your
                browser, in Keploy Console.
              </p>
            </div>
            <div className="grid flex-1 gap-3 sm:grid-cols-2">
              <PathOption
                path={AI_GENERATE}
                icon={FaRocket}
                tone="orange"
                compact
              />
              <PathOption
                path={CHROME_EXTENSION}
                icon={FaLaptopCode}
                tone="orange"
                compact
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default GetStartedPaths;
