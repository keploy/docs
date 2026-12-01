import React, {useState} from "react";
import Layout from "@theme/Layout";
import Head from "@docusaurus/Head";
import Link from "@docusaurus/Link";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import useBaseUrl from "@docusaurus/useBaseUrl";
import {DemoCta} from "../components";
import {
  organizationRef,
  websiteRef,
  breadcrumbList,
} from "../schema/siteEntities";
import styles from "./home.module.css";

// The docs home: what Keploy is, the two ways to build a regression suite,
// and where each product's docs start. It is the page to share.

// The entry points the CollectionPage JSON-LD lists (hrefs include the
// /docs base so they resolve as absolute URLs).
export const HOME_PATHS = [
  {
    name: "Integration testing quickstart",
    description:
      "Connect a Kubernetes cluster, record live traffic and replay it as tests with mocks",
    href: "/docs/integration-testing/quickstart/",
  },
  {
    name: "How Keploy works",
    description:
      "Capture, keep as tests, auto-replay, check every pull request, review and merge",
    href: "/docs/integration-testing/how-it-works/",
  },
  {
    name: "Run on every pull request",
    description: "keploy cloud replay in GitHub Actions, GitLab CI or Jenkins",
    href: "/docs/integration-testing/run-in-ci/",
  },
  {
    name: "API testing",
    description:
      "Generate validated API suites from OpenAPI, Postman, cURL or a live endpoint",
    href: "/docs/api-testing/",
  },
];

const PRODUCTS = [
  {
    title: "Integration Testing",
    to: "/integration-testing/",
    text: "Regression tests with mocks, from real Kubernetes traffic, on every pull request.",
    tag: "Core",
  },
  {
    title: "API Testing",
    to: "/api-testing/",
    text: "AI-generated API suites from OpenAPI, Postman, cURL or browser recordings.",
  },
  {
    title: "UI Testing",
    to: "/ui-testing/",
    text: "Real user sessions in your web app, turned into readable UI flows.",
  },
  {
    title: "Unit Testing",
    to: "/unit-testing/",
    text: "Unit tests generated for the code each pull request changes.",
  },
  {
    title: "API Reference",
    to: "/api-reference/",
    text: "REST APIs, the keploy CLI and the k8s-proxy Helm values.",
  },
];

function TerminalPane() {
  return (
    <pre className={styles.terminalBody}>
      <code>
        <span className={styles.prompt}>$</span> keploy k8s record start --app
        shop.orders
        {"\n"}
        <span className={styles.dim}>
          {" "}
          recording shop.orders · capturing live traffic
        </span>
        {"\n\n"}
        <span className={styles.prompt}>$</span> keploy k8s record stop --app
        shop.orders
        {"\n"}
        <span className={styles.ok}>
          {" "}
          ✓ recorded 214 tests with their mocks
        </span>
        {"\n\n"}
        <span className={styles.prompt}>$</span> keploy cloud replay --app
        shop.orders
        {"\n"}
        <span className={styles.dim}>
          {" "}
          replayed 214 tests · dependencies mocked
        </span>
        {"\n"}
        <span className={styles.ok}> ✓ 214 passed</span>
      </code>
    </pre>
  );
}

// The hero's right side: the CLI and the Console doing the same job; the
// buttons under it pick which one shows.
function Showcase() {
  const consoleShot = useBaseUrl("/img/home/console-deployments.webp");
  const panes = [
    {key: "cli", label: "CLI", title: "example · shop.orders"},
    {key: "console", label: "Console", title: "app.keploy.io"},
  ];
  const [active, setActive] = useState(0);

  return (
    <div className={styles.showcase}>
      <div className={styles.terminal}>
        <div className={styles.terminalBar}>
          <span />
          <span />
          <span />
          <em>{panes[active].title}</em>
        </div>
        <div className={styles.showcaseStage}>
          <div
            className={styles.showcasePane}
            data-active={active === 0}
            aria-hidden={active !== 0}
          >
            <TerminalPane />
          </div>
          <div
            className={`${styles.showcasePane} ${styles.showcaseShot}`}
            data-active={active === 1}
            aria-hidden={active !== 1}
          >
            <img
              src={consoleShot}
              width="1452"
              height="410"
              alt="The Keploy Console listing the shop/orders deployment with its Record and Replay buttons"
              loading="eager"
            />
          </div>
        </div>
      </div>
      <div
        className={styles.showcaseTabs}
        role="group"
        aria-label="Show the CLI or the Console"
      >
        {panes.map((pane, i) => (
          <button
            key={pane.key}
            type="button"
            aria-pressed={active === i}
            className={styles.showcaseTab}
            onClick={() => setActive(i)}
          >
            {pane.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const {siteConfig = {}} = useDocusaurusContext();
  const toAbsoluteUrl = (baseUrl, url) => {
    if (!url) {
      return null;
    }
    if (url.startsWith("http://") || url.startsWith("https://")) {
      return url;
    }
    const trimmedBase = baseUrl?.replace(/\/$/, "") ?? "";
    const normalizedPath = url.startsWith("/") ? url : `/${url}`;
    return `${trimmedBase}${normalizedPath}`;
  };
  const docsUrl = toAbsoluteUrl(siteConfig.url, siteConfig.baseUrl);
  // Home -> Docs breadcrumb, from the shared builder (single source of truth).
  const breadcrumbSchema = breadcrumbList();
  // The rendered <title>, the meta description, the sr-only H1 and the
  // CollectionPage JSON-LD below all derive from these two constants.
  const docsHomeTitle =
    "Keploy Documentation — Regression Tests from Real Traffic";
  const docsHomeDescription =
    "Keploy turns real Kubernetes traffic into regression tests with mocks and checks every pull request against them. Quickstarts, guides and references.";
  // CollectionPage, not Article: this page is an index of the docs, with no
  // single author, publication date or headline.
  const collectionPageSchema = docsUrl
    ? {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "@id": docsUrl,
        name: docsHomeTitle,
        description: docsHomeDescription,
        url: docsUrl,
        isPartOf: websiteRef,
        publisher: organizationRef,
        mainEntity: {
          "@type": "ItemList",
          name: "Ways to get started with Keploy",
          itemListElement: HOME_PATHS.map((path, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: path.name,
            description: path.description,
            url: toAbsoluteUrl(siteConfig.url, path.href),
          })),
        },
      }
    : null;

  return (
    <div className="main">
      <Head>
        {breadcrumbSchema && (
          <script type="application/ld+json">
            {JSON.stringify(breadcrumbSchema)}
          </script>
        )}
        {collectionPageSchema && (
          <script type="application/ld+json">
            {JSON.stringify(collectionPageSchema)}
          </script>
        )}
      </Head>
      <Layout title={docsHomeTitle} description={docsHomeDescription}>
        <main className={styles.home}>
          <h1 className="sr-only">{docsHomeTitle}</h1>

          <section className={styles.hero}>
            <div className={styles.heroText}>
              <span className={styles.eyebrow}>Keploy documentation</span>
              <p className={styles.heroTitle} aria-hidden="true">
                Regression tests from your <span>real traffic</span>
              </p>
              <p className={styles.heroHook}>
                Catch regressions before they ship.
              </p>
              <p className={`${styles.heroLead} ${styles.heroLeadTight}`}>
                Record real API traffic, along with the database queries and
                downstream calls from your Kubernetes environments, then replay
                them deterministically with mocks on your machine or in CI.
              </p>
              <p className={`${styles.heroLead} ${styles.heroLeadTight}`}>
                Mocks make production traffic replayable anywhere, with no
                environment to set up and zero downstream latency.
              </p>
              <p className={styles.heroLead}>
                Get a regression suite in a fraction of the time without writing
                a single test.
              </p>
              <div className={styles.heroActions}>
                <Link
                  className={styles.btnPrimary}
                  to="/integration-testing/quickstart/"
                >
                  Quickstart
                </Link>
                <Link
                  className={styles.btnSecondary}
                  to="/integration-testing/how-it-works/"
                >
                  How Keploy works
                </Link>
              </div>
            </div>
            <Showcase />
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHead}>
              <h2>Two ways to build your regression suite</h2>
              <p>
                Capture from an environment you don't control, or bring your own
                end-to-end tests and let Keploy mock what they touch.
              </p>
            </div>
            <div className={styles.paths}>
              <Link
                className={styles.path}
                to="/integration-testing/how-it-works/"
              >
                <div className={styles.pathHead}>
                  <span className={styles.pathLetter}>A</span>
                  <span className={styles.badgeLive}>Available</span>
                </div>
                <h3>Capture from an environment</h3>
                <p>
                  Record live traffic from staging or production, where you
                  don't control the traffic. Keploy keeps it as your regression
                  suite, checks every pull request against it, and removes
                  outdated tests through review.
                </p>
                <ul>
                  <li>No test code, no SDK</li>
                  <li>Dependencies mocked in CI</li>
                  <li>Changes reviewed like code</li>
                </ul>
                <span className={styles.pathCta}>See how it works →</span>
              </Link>
              <Link
                className={`${styles.path} ${styles.pathSoon}`}
                to="/integration-testing/e2e-tests-with-mocks/"
              >
                <div className={styles.pathHead}>
                  <span className={styles.pathLetter}>B</span>
                  <span className={styles.badgeSoon}>Coming soon</span>
                </div>
                <h3>Your e2e tests with Keploy mocks</h3>
                <p>
                  Write your own end-to-end tests. Keploy records every
                  dependency they hit and mocks it, so the suite runs in your
                  pipeline with no databases or services to start.
                </p>
                <ul>
                  <li>Your tests, your assertions</li>
                  <li>Network-level mocks, no code changes</li>
                  <li>Runs in the pipeline you have</li>
                </ul>
                <span className={styles.pathCta}>Learn more →</span>
              </Link>
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHead}>
              <h2>Products</h2>
            </div>
            <div className={styles.products}>
              {PRODUCTS.map((p) => (
                <Link key={p.title} className={styles.product} to={p.to}>
                  <span className={styles.productTitle}>
                    {p.title}
                    {p.tag ? <em>{p.tag}</em> : null}
                  </span>
                  <span className={styles.productText}>{p.text}</span>
                </Link>
              ))}
            </div>
          </section>
          <div className={styles.section}>
            <DemoCta />
          </div>
        </main>
      </Layout>
    </div>
  );
}
