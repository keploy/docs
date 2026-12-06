import React from "react";

/*
 * Diagrams for the Traffic Replay guides, drawn in the same style as
 * <Architecture /> and <MockerArchitecture /> (the kd-arch classes in
 * src/css/docs-components.css). Below 720px each one is replaced by a
 * stacked list.
 *
 *   <ConnectDiagram />       how a cluster reaches Keploy (connect-cluster)
 *   <CaptureModesDiagram />  DaemonSet vs sidecar (capture-mode)
 *   <AutoReplayTimeline />   when auto-replay rounds run (auto-replay)
 *
 * The drawing parts (Box, Zone, Flow, Arrowhead) are exported for the other
 * diagram files in this folder (CaptureFlowDiagram.js, ReviewDiagrams.js).
 */

const LINE = 21;

export function Box({x, y, w, h, title, lines = [], kind = "node"}) {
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

export function Zone({x, y, w, h, label, kind = "zone"}) {
  return (
    <g className={`kd-arch__${kind}`}>
      <rect x={x} y={y} width={w} height={h} rx="14" />
      <text x={x + 16} y={y + 25} className="kd-arch__label">
        {label}
      </text>
    </g>
  );
}

export function Flow({d, n, at, arrow, dashed}) {
  return (
    <g className="kd-arch__flow">
      <path
        d={d}
        markerEnd={`url(#${arrow})`}
        className={dashed ? "kd-arch__dashed" : undefined}
      />
      {n ? (
        <>
          <circle cx={at[0]} cy={at[1]} r="13" />
          <text x={at[0]} y={at[1] + 5} textAnchor="middle">
            {n}
          </text>
        </>
      ) : null}
    </g>
  );
}

export function Arrowhead({id}) {
  return (
    <defs>
      <marker
        id={id}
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
  );
}

/* How a connected cluster reaches Keploy, over the default tunnel. */
export function ConnectDiagram() {
  const id = "kd-connect";
  const arrow = `${id}-arrow`;
  return (
    <div className="kd-arch">
      <svg
        className="kd-arch__wide"
        viewBox="0 0 840 380"
        role="img"
        aria-labelledby={`${id}-t ${id}-d`}
      >
        <title id={`${id}-t`}>How a cluster connects to Keploy</title>
        <desc id={`${id}-d`}>
          From your machine, keploy k8s connect or the Console's Helm command
          installs k8s-proxy into the keploy namespace of your cluster. The
          proxy dials out to Keploy Cloud over HTTPS and keeps that tunnel open,
          sending a heartbeat. The Console and the CLI reach the proxy back
          through the tunnel, so the cluster needs no inbound route.
        </desc>
        <Arrowhead id={arrow} />

        <Zone x={8} y={8} w={232} h={364} label="Your machine" />
        <Box
          x={28}
          y={64}
          w={192}
          h={104}
          title="Keploy CLI"
          lines={["keploy k8s connect", "or the Helm command"]}
        />
        <Box
          x={28}
          y={216}
          w={192}
          h={104}
          title="Browser"
          lines={["the Keploy Console", "at app.keploy.io"]}
        />

        <Zone x={280} y={8} w={272} h={364} label="Your Kubernetes cluster" />
        <Zone
          x={296}
          y={48}
          w={240}
          h={164}
          label="namespace keploy"
          kind="inner"
        />
        <Box
          x={316}
          y={88}
          w={200}
          h={104}
          title="k8s-proxy"
          lines={["records, auto-replays,", "serves tests to CI"]}
          kind="keploy"
        />
        <Box
          x={316}
          y={240}
          w={200}
          h={104}
          title="Your services"
          lines={["the deployments", "you record"]}
        />

        <Zone x={592} y={8} w={240} h={364} label="Keploy Cloud" kind="cloud" />
        <Box
          x={612}
          y={88}
          w={200}
          h={104}
          title="api.keploy.io"
          lines={["sign-in, heartbeats,", "the tunnel's far end"]}
        />
        <Box
          x={612}
          y={240}
          w={200}
          h={104}
          title="Tests and mocks"
          lines={["recordings and", "replay reports"]}
        />

        {/* 1: install */}
        <Flow arrow={arrow} d="M220 116 H312" n="1" at={[266, 116]} />
        {/* 2: the proxy dials out and keeps the tunnel open */}
        <Flow arrow={arrow} d="M516 128 H608" n="2" at={[562, 128]} />
        {/* 3: the Console reaches the proxy back through the tunnel */}
        <Flow
          arrow={arrow}
          d="M124 320 V358 H572 V172 H608"
          n="3"
          at={[350, 358]}
          dashed
        />
        {/* the proxy captures the services' traffic */}
        <path
          className="kd-arch__plain"
          d="M416 192 V236"
          markerEnd={`url(#${arrow})`}
        />
        <path
          className="kd-arch__plain"
          d="M712 192 V236"
          markerEnd={`url(#${arrow})`}
        />
      </svg>

      <ol className="kd-arch__stack">
        <li className="kd-arch__card">
          <strong>1. Install</strong>
          <span>
            <code>keploy k8s connect</code>, or the Console&apos;s Helm command,
            installs <em>k8s-proxy</em> into the <code>keploy</code> namespace.
          </span>
        </li>
        <li className="kd-arch__card">
          <strong>2. Dial out</strong>
          <span>
            The proxy connects out to <code>api.keploy.io</code> over HTTPS,
            keeps the tunnel open and sends heartbeats.
          </span>
        </li>
        <li className="kd-arch__card">
          <strong>3. Reach back</strong>
          <span>
            The Console and the CLI reach the proxy through that tunnel, so the
            cluster needs no inbound route.
          </span>
        </li>
      </ol>
    </div>
  );
}

/* DaemonSet vs sidecar: where the agent runs while a recording is on. */
export function CaptureModesDiagram() {
  const id = "kd-capture";
  return (
    <div className="kd-arch">
      <svg
        className="kd-arch__wide"
        viewBox="0 0 840 300"
        role="img"
        aria-labelledby={`${id}-t ${id}-d`}
      >
        <title id={`${id}-t`}>DaemonSet and sidecar capture</title>
        <desc id={`${id}-d`}>
          In DaemonSet mode, one Keploy node agent runs on each node and
          captures the app pods on that node with eBPF; the app pods keep a
          single container. In sidecar mode there is no node agent: each
          recorded pod gets a keploy-agent container next to the app container
          while the recording runs.
        </desc>

        <Zone
          x={8}
          y={8}
          w={404}
          h={284}
          label="DaemonSet mode: one agent per node"
        />
        <Zone x={28} y={48} w={364} h={224} label="A node" kind="inner" />
        <Box
          x={48}
          y={88}
          w={152}
          h={164}
          title="Node agent"
          lines={["one pod per node", "eBPF, privileged"]}
          kind="keploy"
        />
        <Box
          x={220}
          y={88}
          w={152}
          h={72}
          title="App pod"
          lines={["your container"]}
        />
        <Box
          x={220}
          y={180}
          w={152}
          h={72}
          title="App pod"
          lines={["your container"]}
        />

        <Zone
          x={428}
          y={8}
          w={404}
          h={284}
          label="Sidecar mode: one agent per pod"
          kind="cloud"
        />
        <Zone
          x={448}
          y={48}
          w={364}
          h={224}
          label="A recorded pod (2/2)"
          kind="inner"
        />
        <Box
          x={468}
          y={88}
          w={152}
          h={164}
          title="Your container"
          lines={["unchanged", "app image"]}
        />
        <Box
          x={640}
          y={88}
          w={152}
          h={164}
          title="keploy-agent"
          lines={["added while", "recording runs"]}
          kind="keploy"
        />
      </svg>

      <ol className="kd-arch__stack">
        <li className="kd-arch__card">
          <strong>DaemonSet</strong>
          <span>
            One privileged node agent per node captures the app pods with eBPF.
            Pods keep one container.
          </span>
        </li>
        <li className="kd-arch__card">
          <strong>Sidecar</strong>
          <span>
            Each recorded pod gets a <code>keploy-agent</code> container next to
            your app while the recording runs.
          </span>
        </li>
      </ol>
    </div>
  );
}

/* When auto-replay rounds run during and after a recording. */
export function AutoReplayTimeline() {
  const id = "kd-autoreplay";
  const arrow = `${id}-arrow`;
  const rounds = [
    {x: 250, label: "Round 1"},
    {x: 430, label: "Round 2"},
  ];
  return (
    <div className="kd-arch">
      <svg
        className="kd-arch__wide"
        viewBox="0 0 840 238"
        role="img"
        aria-labelledby={`${id}-t ${id}-d`}
      >
        <title id={`${id}-t`}>When auto-replay runs</title>
        <desc id={`${id}-d`}>
          A recording starts and captures tests. Round 1 starts one interval (5
          minutes by default) after the first tests are captured. Each round
          first waits the initial delay for the app to start, then replays the
          captured tests. Each later round starts one interval after the
          previous one ends. When the recording stops, a final round replays the
          tests no round has replayed yet, and the tests that replay cleanly
          become the suite.
        </desc>
        <Arrowhead id={arrow} />

        {/* the time axis */}
        <path
          className="kd-arch__plain"
          d="M24 118 H812"
          markerEnd={`url(#${arrow})`}
        />

        <Box
          x={24}
          y={84}
          w={130}
          h={68}
          title="Start"
          lines={["recording"]}
          kind="node"
        />
        {rounds.map((r) => (
          <Box
            key={r.label}
            x={r.x}
            y={84}
            w={120}
            h={68}
            title={r.label}
            lines={["auto-replay"]}
            kind="keploy"
          />
        ))}
        <Box x={604} y={84} w={96} h={68} title="Stop" lines={["recording"]} />
        <Box
          x={712}
          y={84}
          w={104}
          h={68}
          title="Final"
          lines={["new tests"]}
          kind="keploy"
        />

        {/* interval labels */}
        <text x={202} y={70} className="kd-arch__sub" textAnchor="middle">
          interval
        </text>
        <text x={400} y={70} className="kd-arch__sub" textAnchor="middle">
          interval
        </text>
        <text x={580} y={70} className="kd-arch__sub" textAnchor="middle">
          interval ...
        </text>

        <text x={420} y={180} className="kd-arch__sub" textAnchor="middle">
          Each round waits the initial delay for the app to start, then replays.
        </text>
        <text x={420} y={203} className="kd-arch__sub" textAnchor="middle">
          It sorts tests into replayable, noisy and unreplayable.
        </text>
        <text x={420} y={226} className="kd-arch__sub" textAnchor="middle">
          The replayable ones become the suite that pull requests are checked
          against.
        </text>
      </svg>

      <ol className="kd-arch__stack">
        <li className="kd-arch__card">
          <strong>While recording</strong>
          <span>
            Round 1 starts one interval (5 minutes by default) after the first
            tests are captured. Each later round starts one interval after the
            last ends. Every round first waits the initial delay for the app to
            start.
          </span>
        </li>
        <li className="kd-arch__card">
          <strong>When it stops</strong>
          <span>
            A final round replays the tests no round has replayed yet.
          </span>
        </li>
        <li className="kd-arch__card">
          <strong>The result</strong>
          <span>
            Replayable tests become the suite; noisy ones get their noise
            marked; unreplayable ones are left out.
          </span>
        </li>
      </ol>
    </div>
  );
}
