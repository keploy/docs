import React from "react";

/*
 * <Architecture />: where each part of Keploy's integration testing runs and
 * how data moves between them. The numbered flows match the list the page
 * puts under the diagram. Colours come from the theme tokens, so it follows
 * light and dark mode. Below 720px a stacked layout replaces the drawing.
 *
 * Facts it encodes (k8s-proxy chart): the node agent DaemonSet and the
 * auto-replay pods run in the release namespace (`keploy`); the sidecar
 * agent runs in the app's pod.
 */

const LINE = 21;

function Box({x, y, w, h, title, lines = [], kind = "node"}) {
  const cx = x + w / 2;
  const block = 18 + lines.length * LINE;
  const top = y + (h - block) / 2 + 15;
  return (
    <g className={`kd-arch__${kind}`}>
      <rect x={x} y={y} width={w} height={h} rx="10" />
      <text x={cx} y={top} className="kd-arch__title" textAnchor="middle">
        {title}
      </text>
      {lines.map((l, i) => (
        <text
          key={l}
          x={cx}
          y={top + 24 + i * LINE}
          className="kd-arch__sub"
          textAnchor="middle"
        >
          {l}
        </text>
      ))}
    </g>
  );
}

function Zone({x, y, w, h, label, kind = "zone"}) {
  return (
    <g className={`kd-arch__${kind}`}>
      <rect x={x} y={y} width={w} height={h} rx="14" />
      <text x={x + 16} y={y + 25} className="kd-arch__label">
        {label}
      </text>
    </g>
  );
}

function Flow({d, n, at, arrow}) {
  return (
    <g className="kd-arch__flow">
      <path d={d} markerEnd={`url(#${arrow})`} />
      <circle cx={at[0]} cy={at[1]} r="13" />
      <text x={at[0]} y={at[1] + 5} textAnchor="middle">
        {n}
      </text>
    </g>
  );
}

export function Architecture({mode = "saas"}) {
  const selfHosted = mode === "self-hosted";
  const id = selfHosted ? "kd-arch-sh" : "kd-arch";
  return (
    <div className="kd-arch">
      <svg
        className="kd-arch__wide"
        viewBox="0 0 840 620"
        role="img"
        aria-labelledby={`${id}-t ${id}-d`}
      >
        <title id={`${id}-t`}>
          {selfHosted ? "Keploy, self-hosted" : "Keploy with Keploy Cloud"}
        </title>
        <desc id={`${id}-d`}>
          {selfHosted
            ? "In your Kubernetes cluster, a Keploy agent in your service's pod, or a node agent in the keploy namespace, captures traffic for k8s-proxy. k8s-proxy keeps metadata, branches and reviews in your database and recordings in your object storage, and runs auto-replay pods. Your tests, mocks and reports stay in your network. k8s-proxy sends its configured API server (keploy.apiServerUrl, https://api.keploy.io by default or your own self-hosted API server) its sign-in, its heartbeats, usage metering for each recording and replay (namespace, deployment, pod and node names, test and mock counts, resource use, and recorded endpoint paths without bodies), and a daily bug summary: bug counts and unsalted hash keys of pull requests, with no test data. The Keploy Console and your CI runner reach k8s-proxy at its ingress; CI replays the tests against each pull request's image."
            : "In your Kubernetes cluster, a Keploy agent in your service's pod, or a node agent in the keploy namespace, captures traffic for k8s-proxy. k8s-proxy keeps the tests and mocks in sync with Keploy Cloud and runs auto-replay pods. Your CI runner replays the tests against each pull request's image and reports to Keploy Cloud."}
        </desc>
        <defs>
          <marker
            id={`${id}-arrow`}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0 0 L10 5 L0 10 z" className="kd-arch__head" />
          </marker>
        </defs>

        <Zone x={8} y={8} w={504} h={604} label="Your Kubernetes cluster" />

        <Zone
          x={24}
          y={46}
          w={472}
          h={150}
          label="Your app's namespace"
          kind="inner"
        />
        <Zone x={40} y={80} w={440} h={104} label="Pod" kind="pod" />
        <Box
          x={56}
          y={110}
          w={196}
          h={60}
          title="Your service"
          lines={["unchanged"]}
        />
        <Box
          x={268}
          y={110}
          w={196}
          h={60}
          title="Keploy agent"
          lines={["sidecar mode"]}
          kind="keploy"
        />

        <Zone
          x={24}
          y={228}
          w={472}
          h={368}
          label="Namespace: keploy"
          kind="inner"
        />
        <Box
          x={40}
          y={266}
          w={212}
          h={150}
          title="Node agent"
          lines={["DaemonSet mode", "eBPF on each node"]}
          kind="keploy"
        />
        <Box
          x={268}
          y={266}
          w={212}
          h={150}
          title="k8s-proxy"
          lines={[
            "installed with Helm",
            "starts recordings",
            "keeps tests and mocks",
          ]}
          kind="keploy"
        />
        <Box
          x={40}
          y={446}
          w={440}
          h={134}
          title="Auto-replay pods"
          lines={["your service + mocks", "learns noise, flags unstable tests"]}
        />

        {selfHosted ? (
          <>
            <Zone
              x={540}
              y={8}
              w={292}
              h={132}
              label="Keploy Cloud"
              kind="zone"
            />
            <Box
              x={556}
              y={44}
              w={260}
              h={80}
              title="Keploy Console"
              lines={["sign-in and clusters", "your browser → proxy ingress"]}
            />
            <Zone
              x={540}
              y={156}
              w={292}
              h={196}
              label="Your data stores"
              kind="cloud"
            />
            <Box
              x={556}
              y={188}
              w={260}
              h={76}
              title="Database"
              lines={["MongoDB or MySQL", "metadata, branches, reviews"]}
            />
            <Box
              x={556}
              y={270}
              w={260}
              h={76}
              title="Object storage"
              lines={["S3, GCS, Azure or MinIO", "recorded tests and mocks"]}
            />
          </>
        ) : (
          <>
            <Zone
              x={540}
              y={8}
              w={292}
              h={276}
              label="Keploy Cloud"
              kind="cloud"
            />
            <Box x={556} y={44} w={260} h={54} title="Keploy Console" />
            <Box
              x={556}
              y={110}
              w={260}
              h={54}
              title="Tests, mocks and reports"
            />
            <Box
              x={556}
              y={176}
              w={260}
              h={92}
              title="Keploy branches"
              lines={["and reviews"]}
            />
          </>
        )}

        <Zone
          x={540}
          y={selfHosted ? 364 : 332}
          w={292}
          h={selfHosted ? 248 : 280}
          label="Your CI runner"
        />
        <Box
          x={556}
          y={selfHosted ? 396 : 368}
          w={260}
          h={selfHosted ? 88 : 100}
          title="keploy cloud replay"
          lines={["pull request's image", "+ mocks"]}
          kind="keploy"
        />
        <Box
          x={556}
          y={selfHosted ? 502 : 490}
          w={260}
          h={selfHosted ? 94 : 106}
          title="Pull request check"
          lines={["pass, wait for review,", "or fail"]}
        />

        {/* 1: captured traffic to k8s-proxy, from the sidecar agent... */}
        <Flow arrow={`${id}-arrow`} d="M366 170 V264" n="1" at={[366, 212]} />
        {/* ...or from the node agent, which watches the pod with eBPF */}
        <path className="kd-arch__plain kd-arch__dashed" d="M226 266 V184" />
        <path
          className="kd-arch__plain"
          d="M252 341 H266"
          markerEnd={`url(#${id}-arrow)`}
        />
        {/* 2: k8s-proxy and where the data is kept */}
        {selfHosted ? (
          <>
            <Flow
              arrow={`${id}-arrow`}
              d="M480 310 H532 V226 H554"
              n="2"
              at={[506, 310]}
            />
            <path
              className="kd-arch__plain"
              d="M532 308 H554"
              markerEnd={`url(#${id}-arrow)`}
            />
            {/* sign-in, heartbeats, usage metering, and optional bug summary only: no test data goes to Keploy */}
            <path
              className="kd-arch__plain kd-arch__dashed"
              d="M480 284 H518 V100 H538"
              markerEnd={`url(#${id}-arrow)`}
            />
          </>
        ) : (
          <Flow
            arrow={`${id}-arrow`}
            d="M480 310 H526 V137 H554"
            n="2"
            at={[526, 222]}
          />
        )}
        {/* 3: auto-replay */}
        <Flow arrow={`${id}-arrow`} d="M374 416 V444" n="3" at={[400, 430]} />
        {/* 4: CI replay, against Keploy Cloud or the proxy's ingress */}
        {selfHosted ? (
          <Flow arrow={`${id}-arrow`} d="M554 410 H482" n="4" at={[518, 410]} />
        ) : (
          <Flow arrow={`${id}-arrow`} d="M686 366 V270" n="4" at={[686, 308]} />
        )}
        {/* CI result to the pull request */}
        <path
          className="kd-arch__plain"
          d={selfHosted ? "M686 484 V500" : "M686 468 V488"}
          markerEnd={`url(#${id}-arrow)`}
        />
      </svg>

      <ol className="kd-arch__stack">
        <li className="kd-arch__card">
          <strong>Your Kubernetes cluster</strong>
          <span>
            Your service, with a <em>Keploy agent</em> in its pod (sidecar
            mode), or a <em>node agent</em> on each node (DaemonSet mode).
          </span>
          <span>
            <em>k8s-proxy</em>, the node agent and the <em>auto-replay pods</em>{" "}
            run in the <code>keploy</code> namespace.
          </span>
        </li>
        {selfHosted ? (
          <>
            <li className="kd-arch__card">
              <strong>Your data stores</strong>
              <span>
                A database (MongoDB or MySQL) for metadata, branches and
                reviews, and object storage (S3, GCS, Azure or MinIO) for
                recordings.
              </span>
            </li>
            <li className="kd-arch__card">
              <strong>Keploy Cloud</strong>
              <span>
                The Console at app.keploy.io, for sign-in and your clusters.
                Your browser loads the data from k8s-proxy&apos;s ingress.
                k8s-proxy sends its configured API server (
                <code>keploy.apiServerUrl</code>,{" "}
                <code>https://api.keploy.io</code> by default or your own API
                server) its sign-in, its heartbeats, usage metering for each
                recording and replay (namespace, deployment, pod and node names,
                test and mock counts, resource use, and recorded endpoint paths,
                no bodies), and a daily bug summary (bug counts and unsalted
                hash keys of pull requests, no test data).{" "}
                <code>bugSummary.enabled=false</code> turns the summary off.
              </span>
            </li>
          </>
        ) : (
          <li className="kd-arch__card">
            <strong>Keploy Cloud</strong>
            <span>
              The Console, tests, mocks and reports, Keploy branches and
              reviews.
            </span>
          </li>
        )}
        <li className="kd-arch__card">
          <strong>Your CI runner</strong>
          <span>
            <code>keploy cloud replay</code> runs the pull request&apos;s image
            with mocks and sets the pull request check.
            {selfHosted ? " It reaches k8s-proxy at its ingress." : ""}
          </span>
        </li>
      </ol>
    </div>
  );
}
