import React from "react";

/*
 * <MockerArchitecture />: where each part of Universal Mocker runs and how a
 * recording moves between them, drawn in the same style as <Architecture />
 * (the kd-arch classes in src/css/docs-components.css). The numbered flows
 * match the list the page puts under the diagram. Below 720px a stacked list
 * replaces the drawing.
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

function Flow({d, n, at, arrow, dashed}) {
  return (
    <g className="kd-arch__flow">
      <path
        d={d}
        markerEnd={`url(#${arrow})`}
        className={dashed ? "kd-arch__dashed" : undefined}
      />
      <circle cx={at[0]} cy={at[1]} r="13" />
      <text x={at[0]} y={at[1] + 5} textAnchor="middle">
        {n}
      </text>
    </g>
  );
}

export function MockerArchitecture() {
  const id = "kd-mock-arch";
  return (
    <div className="kd-arch">
      <svg
        className="kd-arch__wide"
        viewBox="0 0 840 448"
        role="img"
        aria-labelledby={`${id}-t ${id}-d`}
      >
        <title id={`${id}-t`}>How Universal Mocker records and replays</title>
        <desc id={`${id}-d`}>
          On your machine or CI runner, Keploy sits between your tests (or your
          app) and the databases and services they call. While recording it
          passes each call to the real dependency and saves the call with its
          answer. Signed in, it uploads the recording to Keploy Cloud, on a
          Keploy branch named after your git branch, and your repository keeps
          keploy.yml and keploy.lock. A replay downloads what keploy.lock pins
          and answers every call from it, with the dependencies off.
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

        <Zone x={8} y={8} w={520} h={432} label="Your machine or CI runner" />
        <Box
          x={32}
          y={56}
          w={200}
          h={92}
          title="Your tests or app"
          lines={["your test command", "or keploy record -c"]}
        />
        <Box
          x={296}
          y={56}
          w={208}
          h={92}
          title="Keploy"
          lines={["saves each call", "and its answer"]}
          kind="keploy"
        />

        <Zone
          x={24}
          y={196}
          w={488}
          h={132}
          label="Dependencies (off in a replay)"
          kind="inner"
        />
        <Box
          x={40}
          y={236}
          w={220}
          h={76}
          title="Databases"
          lines={["PostgreSQL, MySQL, Mongo"]}
        />
        <Box
          x={276}
          y={236}
          w={220}
          h={76}
          title="Other services"
          lines={["HTTP and gRPC APIs"]}
        />

        <Box
          x={32}
          y={352}
          w={472}
          h={72}
          title="Your repository"
          lines={["keploy.yml and keploy.lock"]}
        />

        <Zone x={552} y={8} w={280} h={432} label="Keploy Cloud" kind="cloud" />
        <Box
          x={576}
          y={56}
          w={232}
          h={92}
          title="Recordings"
          lines={["on a Keploy branch", "named after your branch"]}
        />
        <Box
          x={576}
          y={180}
          w={232}
          h={76}
          title="Reports"
          lines={["each replay's result"]}
        />

        {/* 1: the tests' calls go through Keploy */}
        <Flow arrow={`${id}-arrow`} d="M232 102 H292" n="1" at={[262, 102]} />
        {/* 2: record passes them to the real dependencies */}
        <Flow
          arrow={`${id}-arrow`}
          d="M400 148 V232"
          n="2"
          at={[400, 182]}
          dashed
        />
        {/* 3: upload the recording */}
        <Flow arrow={`${id}-arrow`} d="M504 84 H572" n="3" at={[538, 84]} />
        {/* 4: a replay downloads what keploy.lock pins */}
        <Flow arrow={`${id}-arrow`} d="M576 124 H508" n="4" at={[538, 124]} />
        {/* the replay's report */}
        <path
          className="kd-arch__plain"
          d="M504 136 Q540 200 572 214"
          markerEnd={`url(#${id}-arrow)`}
        />
      </svg>

      <ol className="kd-arch__stack">
        <li className="kd-arch__card">
          <strong>Your machine or CI runner</strong>
          <span>
            Your tests or your app, with <em>Keploy</em> between them and the
            databases and services they call. Your repository keeps{" "}
            <code>keploy.yml</code> and <code>keploy.lock</code>.
          </span>
        </li>
        <li className="kd-arch__card">
          <strong>Dependencies</strong>
          <span>
            Real while recording. Off in a replay: Keploy answers every call
            from the recording.
          </span>
        </li>
        <li className="kd-arch__card">
          <strong>Keploy Cloud</strong>
          <span>
            Recordings, on a Keploy branch named after your git branch, and the
            report of each replay.
          </span>
        </li>
      </ol>
    </div>
  );
}
