import React from "react";

/*
 * <RecordReplayDiagram />: what a record and a replay do to one test's calls,
 * drawn with the kd-arch classes (src/css/docs-components.css) so it follows
 * the light and dark theme. It replaces a screenshot that had a dark
 * background baked in. Below 720px a stacked list replaces the drawing.
 */

const LINE = 21;

function Box({x, y, w, h, title, lines = [], kind = "node", mono}) {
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
          className={"kd-arch__sub" + (mono ? " kd-arch__mono" : "")}
          textAnchor="middle"
        >
          {l}
        </text>
      ))}
    </g>
  );
}

function Edge({d, label, at, anchor = "middle", arrow, both}) {
  return (
    <g className="kd-arch__flow">
      <path
        d={d}
        markerEnd={`url(#${arrow})`}
        markerStart={both ? `url(#${arrow})` : undefined}
      />
      {label ? (
        <text x={at[0]} y={at[1]} className="kd-arch__edge" textAnchor={anchor}>
          {label}
        </text>
      ) : null}
    </g>
  );
}

export function RecordReplayDiagram() {
  const id = "kd-record-replay";
  const arrow = `${id}-arrow`;
  return (
    <div className="kd-arch">
      <svg
        className="kd-arch__wide"
        viewBox="0 0 840 352"
        role="img"
        aria-labelledby={`${id}-t ${id}-d`}
      >
        <title id={`${id}-t`}>What a record and a replay do</title>
        <desc id={`${id}-d`}>
          Record: your test calls go through Keploy to the real dependency, and
          Keploy saves each call with its answer as a recording, in Keploy Cloud
          and pinned by keploy.lock. Replay: the same test runs again, Keploy
          answers every call from the recording, and the real dependency is
          switched off and never contacted. A call with no recording is refused,
          so that test fails.
        </desc>
        <defs>
          <marker
            id={arrow}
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

        {/* Record */}
        <text x={8} y={67} className="kd-arch__label">
          Record
        </text>
        <Box
          x={96}
          y={24}
          w={190}
          h={76}
          title="Your test"
          lines={["go test, pytest, jest"]}
        />
        <Box
          x={350}
          y={24}
          w={190}
          h={76}
          title="Keploy"
          lines={["keploy mock record"]}
          kind="keploy"
          mono
        />
        <Box
          x={626}
          y={24}
          w={206}
          h={76}
          title="Real dependency"
          lines={["Postgres, Redis, an API"]}
        />
        <Edge d="M286 62 H348" label="call" at={[317, 52]} arrow={arrow} />
        <Edge
          d="M542 62 H624"
          label="real traffic"
          at={[583, 52]}
          arrow={arrow}
          both
        />

        {/* The recording, between the two runs */}
        <Edge
          d="M445 100 V136"
          label="saved"
          at={[456, 123]}
          anchor="start"
          arrow={arrow}
        />
        <Box
          x={350}
          y={138}
          w={190}
          h={76}
          title="Recording"
          lines={["Keploy Cloud + keploy.lock"]}
          kind="cloud"
        />
        <Edge
          d="M445 214 V250"
          label="answers from"
          at={[456, 237]}
          anchor="start"
          arrow={arrow}
        />

        {/* Replay */}
        <text x={8} y={295} className="kd-arch__label">
          Replay
        </text>
        <Box
          x={96}
          y={252}
          w={190}
          h={76}
          title="Same test"
          lines={["laptop or CI"]}
        />
        <Box
          x={350}
          y={252}
          w={190}
          h={76}
          title="Keploy"
          lines={["keploy mock replay"]}
          kind="keploy"
          mono
        />
        <Box
          x={626}
          y={252}
          w={206}
          h={76}
          title="Real dependency"
          lines={["switched off"]}
          kind="off"
        />
        <Edge d="M286 290 H348" label="call" at={[317, 280]} arrow={arrow} />
        <g className="kd-arch__blocked">
          <path d="M542 290 H624" />
          <path d="M575 282 l16 16 M591 282 l-16 16" />
        </g>
        <text
          x={832}
          y={347}
          className="kd-arch__edge kd-arch__warn"
          textAnchor="end"
        >
          A call with no recording is refused, so that test fails
        </text>
      </svg>

      <ol className="kd-arch__stack">
        <li className="kd-arch__card">
          <strong>Record</strong>
          <span>
            Your test's calls go through Keploy to the real dependency. Keploy
            saves each call with its answer.
          </span>
        </li>
        <li className="kd-arch__card">
          <strong>Recording</strong>
          <span>
            Kept in Keploy Cloud, and pinned by <code>keploy.lock</code> in your
            repository.
          </span>
        </li>
        <li className="kd-arch__card">
          <strong>Replay</strong>
          <span>
            The same test runs again and Keploy answers every call from the
            recording. The real dependency is switched off. A call with no
            recording is refused, so that test fails.
          </span>
        </li>
      </ol>
    </div>
  );
}
