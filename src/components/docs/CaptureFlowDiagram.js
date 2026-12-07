import React from "react";
import {Arrowhead, Box, Flow, Zone} from "./TrafficReplayDiagrams";

/*
 * <CaptureFlowDiagram />: how each capture mode records, side by side.
 * <CaptureModesDiagram /> shows where the agent sits; this one shows the
 * steps: who starts the capture, what happens to the app's pods, where the
 * traffic is read and where the tests and mocks go. The numbers on the
 * arrows match the list drawn under each half. Below 720px a stacked list
 * replaces the drawing (the kd-arch classes in src/css/docs-components.css).
 *
 * Facts it encodes, from traffic-replay/connect-cluster/capture-mode.md:
 * - DaemonSet: one agent pod per node; k8s-proxy names the deployment and
 *   containers of each recording, the agents watch for that; recorded pods
 *   restart once per recording and their spec is not changed; the agent
 *   captures with eBPF and sends tests and mocks to the proxy; read-only
 *   recording needs this mode.
 * - Sidecar: an admission webhook adds a keploy-agent container to each
 *   recorded pod (2/2); pods restart when a recording starts and again when
 *   it stops; keploy-agent runs as root with eBPF capabilities and hostPath
 *   mounts (privileged with Low-latency capture).
 */

const DAEMONSET = [
  "k8s-proxy tells the agents what to record",
  "The app's pods restart once",
  "The node agent captures them with eBPF",
  "Tests and mocks go to k8s-proxy",
];
const DAEMONSET_NOTE = "App pods stay unprivileged; read-only needs this";

const SIDECAR = [
  "A webhook adds the agent; the pods restart",
  "The agent captures inside the pod",
  "Tests and mocks go to k8s-proxy",
];
const SIDECAR_NOTES = [
  "On stop, the pods restart again to remove it",
  "Agent needs eBPF caps (privileged on low-latency)",
];

const LEGEND_TOP = 372;
const LEGEND_STEP = 27;

function Legend({x, steps, notes = []}) {
  return (
    <>
      {steps.map((text, i) => {
        const y = LEGEND_TOP + i * LEGEND_STEP;
        return (
          <g key={text} className="kd-arch__flow">
            <circle cx={x} cy={y} r="11" />
            <text x={x} y={y + 5} textAnchor="middle">
              {i + 1}
            </text>
            <text x={x + 20} y={y + 5} className="kd-arch__legend">
              {text}
            </text>
          </g>
        );
      })}
      {notes.map((text, i) => (
        <text
          key={text}
          x={x + 20}
          y={LEGEND_TOP + (steps.length + i) * LEGEND_STEP + 5}
          className="kd-arch__legend kd-arch__legend--note"
        >
          {text}
        </text>
      ))}
    </>
  );
}

export function CaptureFlowDiagram() {
  const id = "kd-capflow";
  const arrow = `${id}-arrow`;
  return (
    <div className="kd-arch">
      <svg
        className="kd-arch__wide"
        viewBox="0 0 840 500"
        role="img"
        aria-labelledby={`${id}-t ${id}-d`}
      >
        <title id={`${id}-t`}>How DaemonSet and sidecar capture work</title>
        <desc id={`${id}-d`}>
          DaemonSet mode: k8s-proxy, in the keploy namespace, tells the node
          agents what to record. The app&apos;s pods restart once, with their
          spec unchanged. The node agent, one per node, captures their traffic
          with eBPF and sends the tests and mocks to k8s-proxy. App pods stay
          unprivileged, and read-only recording needs this mode. Sidecar mode: a
          webhook adds a keploy-agent container to each recorded pod and the
          pods restart. The agent captures the traffic inside the pod and sends
          the tests and mocks to k8s-proxy. When the recording stops, the pods
          restart again to remove the agent. The injected keploy-agent container
          runs as root with eBPF capabilities and hostPath mounts, and is
          privileged with Low-latency capture.
        </desc>
        <Arrowhead id={arrow} />

        {/* DaemonSet */}
        <Zone x={8} y={8} w={404} h={484} label="DaemonSet mode" />
        <Box
          x={28}
          y={48}
          w={364}
          h={64}
          title="k8s-proxy"
          lines={["in the keploy namespace"]}
          kind="keploy"
        />
        <Zone x={28} y={176} w={364} h={164} label="One node" kind="inner" />
        <Box
          x={44}
          y={216}
          w={148}
          h={108}
          title="Node agent"
          lines={["one per node", "eBPF"]}
          kind="keploy"
        />
        <Box
          x={252}
          y={216}
          w={124}
          h={108}
          title="App pod"
          lines={["your container", "spec unchanged"]}
        />
        <Flow arrow={arrow} d="M146 112 V212" n="1" at={[146, 144]} />
        <Flow arrow={arrow} d="M314 112 V212" n="2" at={[314, 144]} />
        <Flow arrow={arrow} d="M252 270 H196" n="3" at={[226, 270]} />
        <Flow arrow={arrow} d="M178 216 V116" n="4" at={[178, 144]} />
        <Legend x={46} steps={DAEMONSET} notes={[DAEMONSET_NOTE]} />

        {/* Sidecar */}
        <Zone x={428} y={8} w={404} h={484} label="Sidecar mode" kind="cloud" />
        <Box
          x={448}
          y={48}
          w={364}
          h={64}
          title="k8s-proxy"
          lines={["in the keploy namespace"]}
          kind="keploy"
        />
        <Zone
          x={448}
          y={176}
          w={364}
          h={164}
          label="One recorded pod (2/2)"
          kind="inner"
        />
        <Box
          x={464}
          y={216}
          w={124}
          h={108}
          title="Your app"
          lines={["container", "unchanged"]}
        />
        <Box
          x={652}
          y={216}
          w={144}
          h={108}
          title="keploy-agent"
          lines={["added while", "it records"]}
          kind="keploy"
        />
        <Flow arrow={arrow} d="M526 112 V172" n="1" at={[526, 142]} />
        <Flow arrow={arrow} d="M588 270 H648" n="2" at={[616, 270]} />
        <Flow arrow={arrow} d="M740 216 V116" n="3" at={[740, 144]} />
        <Legend x={466} steps={SIDECAR} notes={SIDECAR_NOTES} />
      </svg>

      <ol className="kd-arch__stack">
        <li className="kd-arch__card">
          <strong>DaemonSet mode</strong>
          {DAEMONSET.map((text, i) => (
            <span key={text}>
              {i + 1}. {text}.
            </span>
          ))}
          <span>{DAEMONSET_NOTE}.</span>
        </li>
        <li className="kd-arch__card">
          <strong>Sidecar mode</strong>
          {SIDECAR.map((text, i) => (
            <span key={text}>
              {i + 1}. {text}.
            </span>
          ))}
          {SIDECAR_NOTES.map((text) => (
            <span key={text}>{text}.</span>
          ))}
        </li>
      </ol>
    </div>
  );
}
