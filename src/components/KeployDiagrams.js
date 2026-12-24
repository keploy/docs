import React from "react";

// Keploy diagrams as inline SVG. Colours come from Infima variables (see .kd-* in
// src/css/custom.css), so they follow light and dark mode. Facts verified with
// Keploy CLI 3.9.31 and k8s-proxy-chart 3.8.36 or later. Each has a <title> and <desc>.

function Marker({id}) {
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
        <path d="M0,0 L10,5 L0,10 z" className="kd-head" />
      </marker>
    </defs>
  );
}

function Frame({children, label}) {
  return (
    <figure className="kd-figure" aria-label={label}>
      <div className="kd-scroll">{children}</div>
    </figure>
  );
}

export function RecordDiagram() {
  return (
    <Frame label="How keploy record works">
      <svg
        viewBox="0 0 760 360"
        role="img"
        aria-labelledby="kd-d1t kd-d1d"
        className="kd-svg"
      >
        <Marker id="kd-ah-d1" />
        <title id="kd-d1t">How keploy record works</title>
        <desc id="kd-d1d">
          Keploy starts your app. A client sends requests. Keploy's hooks
          capture each request and response as a test case. Outgoing calls go
          through Keploy's proxy to the real dependency and are saved as mocks.
          Everything is written to keploy/test-set-N in your project.
        </desc>
        <rect className="kd-b" x="10" y="20" width="160" height="66" rx="10" />
        <text className="kd-t" x="90" y="48" textAnchor="middle">
          Client
        </text>
        <text className="kd-m" x="90" y="68" textAnchor="middle">
          curl, Postman, browser
        </text>
        <rect
          className="kd-b kd-acc"
          x="300"
          y="20"
          width="160"
          height="66"
          rx="10"
        />
        <text className="kd-t" x="380" y="48" textAnchor="middle">
          Your app
        </text>
        <text className="kd-m" x="380" y="68" textAnchor="middle">
          started by Keploy
        </text>
        <rect className="kd-b" x="590" y="20" width="160" height="66" rx="10" />
        <text className="kd-t" x="670" y="48" textAnchor="middle">
          Dependencies
        </text>
        <text className="kd-m" x="670" y="68" textAnchor="middle">
          databases, APIs
        </text>
        <line
          className="kd-l"
          x1="170"
          y1="53"
          x2="298"
          y2="53"
          markerEnd="url(#kd-ah-d1)"
        />
        <text className="kd-s" x="234" y="45" textAnchor="middle">
          request
        </text>
        <line
          className="kd-l"
          x1="460"
          y1="53"
          x2="588"
          y2="53"
          markerEnd="url(#kd-ah-d1)"
        />
        <text className="kd-s" x="524" y="45" textAnchor="middle">
          outgoing call
        </text>
        <rect
          className="kd-z"
          x="200"
          y="118"
          width="550"
          height="96"
          rx="12"
        />
        <text className="kd-k" x="216" y="138">
          KEPLOY AGENT
        </text>
        <rect className="kd-b" x="216" y="146" width="250" height="56" rx="8" />
        <text className="kd-t" x="341" y="169" textAnchor="middle">
          Hooks
        </text>
        <text className="kd-m" x="341" y="189" textAnchor="middle">
          eBPF on Linux, shim on macOS/Windows
        </text>
        <rect className="kd-b" x="484" y="146" width="250" height="56" rx="8" />
        <text className="kd-t" x="609" y="169" textAnchor="middle">
          Proxy and DNS
        </text>
        <text className="kd-m" x="609" y="189" textAnchor="middle">
          :16789 and :26789, forward and record
        </text>
        <line
          className="kd-l kd-d"
          x1="341"
          y1="86"
          x2="341"
          y2="144"
          markerEnd="url(#kd-ah-d1)"
        />
        <text className="kd-s" x="349" y="112">
          request + response
        </text>
        <line
          className="kd-l kd-d"
          x1="560"
          y1="56"
          x2="560"
          y2="144"
          markerEnd="url(#kd-ah-d1)"
        />
        <text className="kd-s" x="568" y="112">
          call + real reply
        </text>
        <rect
          className="kd-f"
          x="10"
          y="240"
          width="740"
          height="104"
          rx="10"
        />
        <text className="kd-c" x="26" y="264">
          keploy/test-set-0/
        </text>
        <text className="kd-c" x="216" y="300">
          tests/*.yaml
        </text>
        <text className="kd-m" x="216" y="320">
          one file per request
        </text>
        <text className="kd-c" x="484" y="300">
          mocks.yaml
        </text>
        <text className="kd-m" x="484" y="320">
          every outgoing call
        </text>
        <text className="kd-m" x="26" y="300">
          also: config.yaml,
        </text>
        <text className="kd-m" x="26" y="320">
          mappings.yaml
        </text>
        <line
          className="kd-l"
          x1="341"
          y1="202"
          x2="341"
          y2="280"
          markerEnd="url(#kd-ah-d1)"
        />
        <line
          className="kd-l"
          x1="609"
          y1="202"
          x2="609"
          y2="280"
          markerEnd="url(#kd-ah-d1)"
        />
        <text className="kd-s" x="740" y="264" textAnchor="end">
          a new test-set-N per record
        </text>
      </svg>
    </Frame>
  );
}

export function ReplayDiagram() {
  return (
    <Frame label="How keploy test works">
      <svg
        viewBox="0 0 760 330"
        role="img"
        aria-labelledby="kd-d2t kd-d2d"
        className="kd-svg"
      >
        <Marker id="kd-ah-d2" />
        <title id="kd-d2t">How keploy test works</title>
        <desc id="kd-d2d">
          keploy test starts your app and waits for it. It sends each recorded
          request, answers the app's outgoing calls from mocks.yaml so no
          database or service needs to run, compares each response with the
          recording while ignoring noisy fields, and writes a report.
        </desc>
        <rect
          className="kd-b kd-acc"
          x="10"
          y="30"
          width="170"
          height="80"
          rx="10"
        />
        <text className="kd-t" x="95" y="60" textAnchor="middle">
          keploy test
        </text>
        <text className="kd-m" x="95" y="80" textAnchor="middle">
          starts the app, waits
        </text>
        <text className="kd-m" x="95" y="97" textAnchor="middle">
          --delay 5 or --health-url
        </text>
        <rect className="kd-b" x="300" y="30" width="160" height="80" rx="10" />
        <text className="kd-t" x="380" y="65" textAnchor="middle">
          Your app
        </text>
        <text className="kd-m" x="380" y="85" textAnchor="middle">
          your new code
        </text>
        <rect
          className="kd-b kd-dash"
          x="590"
          y="30"
          width="160"
          height="80"
          rx="10"
        />
        <text className="kd-t" x="670" y="60" textAnchor="middle">
          mocks.yaml
        </text>
        <text className="kd-m" x="670" y="80" textAnchor="middle">
          answers every call
        </text>
        <text className="kd-m" x="670" y="97" textAnchor="middle">
          no database running
        </text>
        <line
          className="kd-l"
          x1="180"
          y1="56"
          x2="298"
          y2="56"
          markerEnd="url(#kd-ah-d2)"
        />
        <text className="kd-s" x="239" y="48" textAnchor="middle">
          recorded request
        </text>
        <line
          className="kd-l"
          x1="298"
          y1="88"
          x2="182"
          y2="88"
          markerEnd="url(#kd-ah-d2)"
        />
        <text className="kd-s" x="239" y="106" textAnchor="middle">
          response
        </text>
        <line
          className="kd-l"
          x1="460"
          y1="70"
          x2="588"
          y2="70"
          markerEnd="url(#kd-ah-d2)"
        />
        <text className="kd-s" x="524" y="62" textAnchor="middle">
          outgoing call
        </text>
        <line
          className="kd-l"
          x1="95"
          y1="110"
          x2="95"
          y2="158"
          markerEnd="url(#kd-ah-d2)"
        />
        <rect className="kd-z" x="10" y="160" width="740" height="70" rx="10" />
        <text className="kd-t" x="380" y="190" textAnchor="middle">
          Compare each response with the recorded one
        </text>
        <text className="kd-m" x="380" y="212" textAnchor="middle">
          fields learned as noise (dates, IDs) are ignored; pass or fail per
          test
        </text>
        <line
          className="kd-l"
          x1="200"
          y1="230"
          x2="200"
          y2="258"
          markerEnd="url(#kd-ah-d2)"
        />
        <line
          className="kd-l"
          x1="560"
          y1="230"
          x2="560"
          y2="258"
          markerEnd="url(#kd-ah-d2)"
        />
        <rect className="kd-f" x="10" y="260" width="380" height="56" rx="10" />
        <text className="kd-c" x="26" y="284">
          keploy/reports/test-run-1/
        </text>
        <text className="kd-c" x="26" y="304">
          {" "}
          test-set-0-report.yaml
        </text>
        <rect
          className="kd-f"
          x="410"
          y="260"
          width="340"
          height="56"
          rx="10"
        />
        <text className="kd-c" x="426" y="284">
          === KEPLOY NEXT ===
        </text>
        <text className="kd-c" x="426" y="304">
          phase: verified_green
        </text>
      </svg>
    </Frame>
  );
}

export function ArchitectureDiagram() {
  return (
    <Frame label="Keploy architecture on one machine">
      <svg
        viewBox="0 0 760 430"
        role="img"
        aria-labelledby="kd-d3t kd-d3d"
        className="kd-svg"
      >
        <Marker id="kd-ah-d3" />
        <title id="kd-d3t">Keploy architecture on one machine</title>
        <desc id="kd-d3d">
          The keploy CLI starts your app and a separate Keploy agent process.
          The agent hooks the app, runs a proxy on port 16789 and a DNS server
          on port 26789, and records or mocks outgoing calls. Tests, mocks and
          reports are files in the keploy folder. The CLI talks to api.keploy.io
          for sign-in, which is required, for the mock registry, for test
          reports and for usage metrics.
        </desc>
        <rect className="kd-z" x="10" y="10" width="480" height="410" rx="14" />
        <text className="kd-k" x="26" y="32">
          YOUR MACHINE OR CI RUNNER
        </text>
        <rect
          className="kd-b kd-acc"
          x="26"
          y="46"
          width="200"
          height="98"
          rx="10"
        />
        <text className="kd-t" x="126" y="72" textAnchor="middle">
          keploy CLI
        </text>
        <text className="kd-m" x="126" y="92" textAnchor="middle">
          record, test, status
        </text>
        <text className="kd-m" x="126" y="110" textAnchor="middle">
          starts app and agent,
        </text>
        <text className="kd-m" x="126" y="128" textAnchor="middle">
          compares, prints NEXT
        </text>
        <rect className="kd-b" x="270" y="46" width="204" height="98" rx="10" />
        <text className="kd-t" x="372" y="80" textAnchor="middle">
          Your app
        </text>
        <text className="kd-m" x="372" y="100" textAnchor="middle">
          unchanged code
        </text>
        <text className="kd-m" x="372" y="118" textAnchor="middle">
          native, Docker or Compose
        </text>
        <rect
          className="kd-b kd-dash"
          x="26"
          y="170"
          width="448"
          height="128"
          rx="10"
        />
        <text className="kd-t" x="250" y="194" textAnchor="middle">
          Keploy agent (separate process)
        </text>
        <rect className="kd-b" x="40" y="208" width="130" height="76" rx="8" />
        <text className="kd-t" x="105" y="234" textAnchor="middle">
          Hooks
        </text>
        <text className="kd-m" x="105" y="254" textAnchor="middle">
          eBPF on Linux
        </text>
        <text className="kd-m" x="105" y="270" textAnchor="middle">
          shim on Mac/Win
        </text>
        <rect className="kd-b" x="185" y="208" width="130" height="76" rx="8" />
        <text className="kd-t" x="250" y="234" textAnchor="middle">
          Proxy
        </text>
        <text className="kd-m" x="250" y="254" textAnchor="middle">
          :16789
        </text>
        <text className="kd-m" x="250" y="270" textAnchor="middle">
          record or mock
        </text>
        <rect className="kd-b" x="330" y="208" width="130" height="76" rx="8" />
        <text className="kd-t" x="395" y="234" textAnchor="middle">
          DNS
        </text>
        <text className="kd-m" x="395" y="254" textAnchor="middle">
          :26789
        </text>
        <text className="kd-m" x="395" y="270" textAnchor="middle">
          routes app lookups
        </text>
        <rect className="kd-f" x="26" y="322" width="448" height="84" rx="10" />
        <text className="kd-c" x="42" y="346">
          keploy.yml
        </text>
        <text className="kd-c" x="42" y="368">
          keploy/test-set-N/ tests, mocks.yaml, config.yaml
        </text>
        <text className="kd-c" x="42" y="390">
          keploy/reports/ (git-ignored with mocks.yaml)
        </text>
        <line
          className="kd-l"
          x1="226"
          y1="95"
          x2="268"
          y2="95"
          markerEnd="url(#kd-ah-d3)"
        />
        <line
          className="kd-l"
          x1="126"
          y1="144"
          x2="126"
          y2="168"
          markerEnd="url(#kd-ah-d3)"
        />
        <line
          className="kd-l kd-d"
          x1="372"
          y1="144"
          x2="372"
          y2="206"
          markerEnd="url(#kd-ah-d3)"
          markerStart="url(#kd-ah-d3)"
        />
        <line
          className="kd-l"
          x1="126"
          y1="298"
          x2="126"
          y2="320"
          markerEnd="url(#kd-ah-d3)"
          markerStart="url(#kd-ah-d3)"
        />
        <rect className="kd-b" x="560" y="46" width="190" height="66" rx="10" />
        <text className="kd-t" x="655" y="74" textAnchor="middle">
          Dependencies
        </text>
        <text className="kd-m" x="655" y="94" textAnchor="middle">
          record only
        </text>
        <line
          className="kd-l"
          x1="474"
          y1="196"
          x2="558"
          y2="114"
          markerEnd="url(#kd-ah-d3)"
        />
        <text className="kd-s" x="552" y="160">
          real call
        </text>
        <rect
          className="kd-b kd-dash"
          x="530"
          y="200"
          width="220"
          height="220"
          rx="12"
        />
        <text className="kd-t" x="640" y="226" textAnchor="middle">
          Keploy cloud
        </text>
        <text className="kd-m" x="640" y="244" textAnchor="middle">
          api.keploy.io
        </text>
        <text className="kd-m" x="546" y="276">
          Sign-in: required for
        </text>
        <text className="kd-m" x="546" y="294">
          record and test
        </text>
        <text className="kd-m" x="546" y="322">
          Mock registry: green run
        </text>
        <text className="kd-m" x="546" y="340">
          uploads mocks, pinned by hash
        </text>
        <text className="kd-m" x="546" y="368">
          Reports: link after replay
        </text>
        <text className="kd-m" x="546" y="396">
          Usage metrics per test run
        </text>
        <path
          className="kd-l kd-d"
          d="M228,58 H250 V30 H512 V310 H528"
          markerEnd="url(#kd-ah-d3)"
          markerStart="url(#kd-ah-d3)"
        />
        <text className="kd-s" x="380" y="24" textAnchor="middle">
          HTTPS to api.keploy.io
        </text>
      </svg>
    </Frame>
  );
}

export function RecordToCIDiagram() {
  return (
    <Frame label="From first record to CI">
      <svg
        viewBox="0 0 760 210"
        role="img"
        aria-labelledby="kd-d4t kd-d4d"
        className="kd-svg"
      >
        <Marker id="kd-ah-d4" />
        <title id="kd-d4t">From first record to CI</title>
        <desc id="kd-d4d">
          Five steps: record and send requests; stop with Ctrl+C, which runs an
          automatic replay that learns noisy fields; on a green run Keploy
          uploads the mocks and pins their hash in config.yaml; commit tests,
          config.yaml and keploy.yml while mocks.yaml and reports stay ignored;
          CI runs keploy test with KEPLOY_API_KEY and downloads the mocks by
          hash.
        </desc>
        <line className="kd-l" x1="70" y1="50" x2="690" y2="50" />
        <circle className="kd-n" cx="70" cy="50" r="16" />
        <text className="kd-nt" x="70" y="55" textAnchor="middle">
          1
        </text>
        <circle className="kd-n" cx="225" cy="50" r="16" />
        <text className="kd-nt" x="225" y="55" textAnchor="middle">
          2
        </text>
        <circle className="kd-n" cx="380" cy="50" r="16" />
        <text className="kd-nt" x="380" y="55" textAnchor="middle">
          3
        </text>
        <circle className="kd-n" cx="535" cy="50" r="16" />
        <text className="kd-nt" x="535" y="55" textAnchor="middle">
          4
        </text>
        <circle className="kd-n" cx="690" cy="50" r="16" />
        <text className="kd-nt" x="690" y="55" textAnchor="middle">
          5
        </text>
        <text className="kd-t" x="70" y="94" textAnchor="middle">
          Record
        </text>
        <text className="kd-m" x="70" y="114" textAnchor="middle">
          keploy record
        </text>
        <text className="kd-m" x="70" y="132" textAnchor="middle">
          send requests
        </text>
        <text className="kd-t" x="225" y="94" textAnchor="middle">
          Ctrl+C
        </text>
        <text className="kd-m" x="225" y="114" textAnchor="middle">
          auto-replay learns
        </text>
        <text className="kd-m" x="225" y="132" textAnchor="middle">
          noisy fields
        </text>
        <text className="kd-t" x="380" y="94" textAnchor="middle">
          Green run
        </text>
        <text className="kd-m" x="380" y="114" textAnchor="middle">
          mocks uploaded,
        </text>
        <text className="kd-m" x="380" y="132" textAnchor="middle">
          hash in config.yaml
        </text>
        <text className="kd-t" x="535" y="94" textAnchor="middle">
          Commit
        </text>
        <text className="kd-m" x="535" y="114" textAnchor="middle">
          tests/, config.yaml,
        </text>
        <text className="kd-m" x="535" y="132" textAnchor="middle">
          keploy.yml
        </text>
        <text className="kd-s" x="535" y="152" textAnchor="middle">
          mocks.yaml ignored
        </text>
        <text className="kd-t" x="690" y="94" textAnchor="middle">
          CI
        </text>
        <text className="kd-m" x="690" y="114" textAnchor="middle">
          keploy test with
        </text>
        <text className="kd-m" x="690" y="132" textAnchor="middle">
          KEPLOY_API_KEY
        </text>
        <text className="kd-s" x="690" y="152" textAnchor="middle">
          mocks fetched by hash
        </text>
        <text className="kd-s" x="380" y="194" textAnchor="middle">
          With --disableAutoReplay, mocks are pinned only after keploy test
          passes.
        </text>
      </svg>
    </Frame>
  );
}

export function KubernetesDiagram() {
  return (
    <Frame label="Keploy on Kubernetes">
      <svg
        viewBox="0 0 760 470"
        role="img"
        aria-labelledby="kd-d5t kd-d5d"
        className="kd-svg"
      >
        <Marker id="kd-ah-d5" />
        <title id="kd-d5t">Keploy on Kubernetes</title>
        <desc id="kd-d5d">
          You connect a cluster from the dashboard or with keploy k8s setup or
          connect. The k8s-proxy runs in the keploy namespace with an HTTPS API
          and an admission webhook. Capture runs either as a per-node DaemonSet
          agent, the default for keploy k8s connect, or as a sidecar the webhook
          injects, the Helm chart default. With selfHosted false, Keploy cloud
          stores tests, mocks and reports. With selfHosted true, MongoDB and
          object storage run in the cluster and the configured API server
          (keploy.apiServerUrl, https://api.keploy.io by default or your own API
          server) receives sign-in, heartbeats, usage metering, and a daily bug
          summary only.
        </desc>
        <rect
          className="kd-b kd-acc"
          x="10"
          y="10"
          width="300"
          height="62"
          rx="10"
        />
        <text className="kd-t" x="160" y="36" textAnchor="middle">
          You
        </text>
        <text className="kd-m" x="160" y="56" textAnchor="middle">
          dashboard, or keploy k8s setup / connect
        </text>
        <rect
          className="kd-b kd-dash"
          x="470"
          y="10"
          width="280"
          height="62"
          rx="10"
        />
        <text className="kd-t" x="610" y="36" textAnchor="middle">
          Keploy cloud (api.keploy.io)
        </text>
        <text className="kd-m" x="610" y="56" textAnchor="middle">
          tests, mocks, reports when selfHosted=false
        </text>
        <rect className="kd-z" x="10" y="96" width="740" height="364" rx="14" />
        <text className="kd-k" x="26" y="118">
          YOUR CLUSTER
        </text>
        <rect
          className="kd-b"
          x="26"
          y="130"
          width="330"
          height="104"
          rx="10"
        />
        <text className="kd-t" x="191" y="154" textAnchor="middle">
          keploy namespace: k8s-proxy
        </text>
        <text className="kd-m" x="191" y="176" textAnchor="middle">
          HTTPS API /record /test /status
        </text>
        <text className="kd-m" x="191" y="196" textAnchor="middle">
          admission webhook (injects sidecars)
        </text>
        <text className="kd-m" x="191" y="216" textAnchor="middle">
          one pod with selfHosted=false
        </text>
        <rect
          className="kd-b kd-dash"
          x="386"
          y="130"
          width="348"
          height="104"
          rx="10"
        />
        <text className="kd-t" x="560" y="154" textAnchor="middle">
          Only when selfHosted=true
        </text>
        <text className="kd-m" x="560" y="176" textAnchor="middle">
          MongoDB: tests, reports, schemas
        </text>
        <text className="kd-m" x="560" y="196" textAnchor="middle">
          object storage (objectStorage): mocks
        </text>
        <text className="kd-m" x="560" y="216" textAnchor="middle">
          sends API server: sign-in, heartbeats, metering
        </text>
        <line
          className="kd-l"
          x1="160"
          y1="72"
          x2="160"
          y2="128"
          markerEnd="url(#kd-ah-d5)"
        />
        <text className="kd-s" x="168" y="104">
          HTTPS
        </text>
        <line
          className="kd-l kd-d"
          x1="356"
          y1="150"
          x2="560"
          y2="74"
          markerEnd="url(#kd-ah-d5)"
          markerStart="url(#kd-ah-d5)"
        />
        <text className="kd-k" x="26" y="264">
          YOUR APP NAMESPACE: PICK ONE CAPTURE MODE
        </text>
        <rect
          className="kd-b"
          x="26"
          y="276"
          width="348"
          height="168"
          rx="10"
        />
        <text className="kd-t" x="200" y="300" textAnchor="middle">
          DaemonSet mode
        </text>
        <text className="kd-s" x="200" y="318" textAnchor="middle">
          default for keploy k8s connect
        </text>
        <rect className="kd-f" x="42" y="332" width="150" height="96" rx="8" />
        <text className="kd-c" x="117" y="360" textAnchor="middle">
          app pod
        </text>
        <text className="kd-m" x="117" y="382" textAnchor="middle">
          unchanged
        </text>
        <rect
          className="kd-b kd-acc"
          x="208"
          y="332"
          width="150"
          height="96"
          rx="8"
        />
        <text className="kd-c" x="283" y="356" textAnchor="middle">
          node agent
        </text>
        <text className="kd-m" x="283" y="378" textAnchor="middle">
          one per node,
        </text>
        <text className="kd-m" x="283" y="396" textAnchor="middle">
          sessions via
        </text>
        <text className="kd-m" x="283" y="414" textAnchor="middle">
          labelled ConfigMaps
        </text>
        <rect
          className="kd-b"
          x="386"
          y="276"
          width="348"
          height="168"
          rx="10"
        />
        <text className="kd-t" x="560" y="300" textAnchor="middle">
          Sidecar mode
        </text>
        <text className="kd-s" x="560" y="318" textAnchor="middle">
          Helm chart default (daemonset.enabled=false)
        </text>
        <rect className="kd-f" x="402" y="332" width="316" height="96" rx="8" />
        <text className="kd-c" x="560" y="356" textAnchor="middle">
          app pod
        </text>
        <rect className="kd-b" x="418" y="366" width="130" height="50" rx="6" />
        <text className="kd-m" x="483" y="396" textAnchor="middle">
          app container
        </text>
        <rect
          className="kd-b kd-acc"
          x="572"
          y="366"
          width="130"
          height="50"
          rx="6"
        />
        <text className="kd-m" x="637" y="389" textAnchor="middle">
          Keploy agent
        </text>
        <text className="kd-m" x="637" y="406" textAnchor="middle">
          injected sidecar
        </text>
      </svg>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// Key features diagrams
// ---------------------------------------------------------------------------

export function FlowDiagram() {
  const rows = [
    {
      y: 46,
      req: "POST /login",
      res: "returns a token",
      call: "SELECT user ...",
    },
    {
      y: 136,
      req: "POST /orders",
      res: "sends the token",
      call: "INSERT INTO orders ...",
    },
    {
      y: 226,
      req: "GET /orders/42",
      res: "reads what it wrote",
      call: "SELECT order 42 ...",
    },
  ];
  return (
    <Frame label="A multi-step flow recorded as tests and mocks">
      <svg
        viewBox="0 0 760 330"
        role="img"
        aria-labelledby="kd-f1t kd-f1d"
        className="kd-svg"
      >
        <title id="kd-f1t">A multi-step flow recorded as tests and mocks</title>
        <desc id="kd-f1d">
          Three requests in order: log in, create an order with the token, read
          the order back. Each request becomes a test case and each database
          call the app makes becomes a mock, in the order they happened. The
          token from the first response flows into the second request; keploy
          templatize keeps that working on replay.
        </desc>
        <Marker id="kd-ah-f1" />
        <text className="kd-k" x="10" y="24">
          REQUESTS YOU SEND: TEST CASES
        </text>
        <text className="kd-k" x="530" y="24">
          CALLS YOUR APP MAKES: MOCKS
        </text>
        <rect
          className="kd-b kd-acc"
          x="300"
          y="40"
          width="160"
          height="246"
          rx="10"
        />
        <text className="kd-t" x="380" y="158" textAnchor="middle">
          Your app
        </text>
        <text className="kd-m" x="380" y="178" textAnchor="middle">
          unchanged code
        </text>
        {rows.map((r, i) => (
          <g key={r.req}>
            <rect
              className="kd-b"
              x="10"
              y={r.y}
              width="230"
              height="60"
              rx="8"
            />
            <text className="kd-c" x="26" y={r.y + 26}>{`${i + 1}. ${
              r.req
            }`}</text>
            <text className="kd-m" x="26" y={r.y + 46}>
              {r.res}
            </text>
            <line
              className="kd-l"
              x1="240"
              y1={r.y + 30}
              x2="298"
              y2={r.y + 30}
              markerEnd="url(#kd-ah-f1)"
            />
            <rect
              className="kd-f"
              x="520"
              y={r.y}
              width="230"
              height="60"
              rx="8"
            />
            <text className="kd-c" x="536" y={r.y + 35}>
              {r.call}
            </text>
            <line
              className="kd-l"
              x1="460"
              y1={r.y + 30}
              x2="518"
              y2={r.y + 30}
              markerEnd="url(#kd-ah-f1)"
            />
          </g>
        ))}
        <line
          className="kd-l kd-d"
          x1="190"
          y1="106"
          x2="190"
          y2="134"
          markerEnd="url(#kd-ah-f1)"
        />
        <text className="kd-s" x="198" y="125">
          token
        </text>
        <text className="kd-s" x="10" y="312">
          The token from step 1 flows into step 2. keploy templatize keeps it
          working on replay, when the app issues a new token.
        </text>
      </svg>
    </Frame>
  );
}

export function NoiseDiagram() {
  const rec = [
    '"id": 7,',
    '"name": "pikachu",',
    '"createdAt": "...23:34:03Z",',
    '"requestId": "a91f..."',
  ];
  const rep = [
    '"id": 7,',
    '"name": "pikachu",',
    '"createdAt": "...23:34:42Z",',
    '"requestId": "c03b..."',
  ];
  return (
    <Frame label="How Keploy finds noisy fields">
      <svg
        viewBox="0 0 760 330"
        role="img"
        aria-labelledby="kd-f2t kd-f2d"
        className="kd-svg"
      >
        <title id="kd-f2t">How Keploy finds noisy fields</title>
        <desc id="kd-f2d">
          Right after recording, Keploy replays each test once. Fields whose
          values differ between the recorded and the replayed response, such as
          a timestamp and a request ID, are saved as noise in the test case.
          Later runs ignore those fields and compare everything else.
        </desc>
        <Marker id="kd-ah-f2" />
        <text className="kd-k" x="10" y="22">
          EXAMPLE VALUES
        </text>
        {[
          ["Recorded response", rec, 10],
          ["Replayed right after recording", rep, 400],
        ].map(([t, lines, x]) => (
          <g key={t}>
            <rect
              className="kd-b"
              x={x}
              y="34"
              width="350"
              height="150"
              rx="10"
            />
            <text className="kd-t" x={x + 16} y="60">
              {t}
            </text>
            {lines.map((l, i) => (
              <g key={l}>
                {i >= 2 && (
                  <rect
                    className="kd-b kd-acc kd-dash"
                    x={x + 10}
                    y={78 + i * 24}
                    width="330"
                    height="22"
                    rx="4"
                  />
                )}
                <text className="kd-c" x={x + 20} y={94 + i * 24}>
                  {l}
                </text>
              </g>
            ))}
          </g>
        ))}
        <line
          className="kd-l"
          x1="380"
          y1="200"
          x2="380"
          y2="226"
          markerEnd="url(#kd-ah-f2)"
        />
        <rect
          className="kd-f"
          x="130"
          y="228"
          width="500"
          height="56"
          rx="10"
        />
        <text className="kd-c" x="150" y="252">
          assertions.noise: body.createdAt, body.requestId
        </text>
        <text className="kd-m" x="150" y="273">
          saved in the test case; every other field must still match
        </text>
        <text className="kd-s" x="10" y="316">
          Fields that differ between the two runs are learned as noise. A real
          change in any other field still fails the test.
        </text>
      </svg>
    </Frame>
  );
}

export function CoverageDiagram() {
  return (
    <Frame label="Combined coverage from Keploy tests and unit tests">
      <svg
        viewBox="0 0 760 250"
        role="img"
        aria-labelledby="kd-f3t kd-f3d"
        className="kd-svg"
      >
        <title id="kd-f3t">
          Combined coverage from Keploy tests and unit tests
        </title>
        <desc id="kd-f3d">
          Run keploy test against an app built with coverage on, and run your
          unit tests with coverage on. Merge the two outputs with your
          language's coverage tool into one report.
        </desc>
        <Marker id="kd-ah-f3" />
        <rect
          className="kd-b kd-acc"
          x="10"
          y="20"
          width="300"
          height="80"
          rx="10"
        />
        <text className="kd-t" x="160" y="50" textAnchor="middle">
          keploy test
        </text>
        <text className="kd-m" x="160" y="72" textAnchor="middle">
          app built with coverage on
        </text>
        <text className="kd-m" x="160" y="90" textAnchor="middle">
          (go build -cover, nyc, coverage.py)
        </text>
        <rect className="kd-b" x="10" y="140" width="300" height="80" rx="10" />
        <text className="kd-t" x="160" y="170" textAnchor="middle">
          Your unit tests
        </text>
        <text className="kd-m" x="160" y="192" textAnchor="middle">
          go test, Jest, pytest
        </text>
        <text className="kd-m" x="160" y="210" textAnchor="middle">
          with coverage on
        </text>
        <path
          className="kd-l"
          d="M310,60 C380,60 380,110 448,118"
          markerEnd="url(#kd-ah-f3)"
        />
        <path
          className="kd-l"
          d="M310,180 C380,180 380,132 448,124"
          markerEnd="url(#kd-ah-f3)"
        />
        <rect className="kd-f" x="450" y="80" width="300" height="84" rx="10" />
        <text className="kd-t" x="600" y="110" textAnchor="middle">
          One combined report
        </text>
        <text className="kd-m" x="600" y="132" textAnchor="middle">
          go tool covdata, nyc merge,
        </text>
        <text className="kd-m" x="600" y="150" textAnchor="middle">
          coverage combine --append
        </text>
      </svg>
    </Frame>
  );
}
