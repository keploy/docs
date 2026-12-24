import React from "react";
import {Arrowhead, Box, Zone} from "./TrafficReplayDiagrams";

/*
 * Two small diagrams for the review guides, in the style of the other
 * Traffic Replay diagrams (the kd-arch classes in
 * src/css/docs-components.css). Below 720px a stacked list replaces each.
 *
 *   <CiOutcomesDiagram />    what `keploy cloud replay` does on a pull
 *                            request (traffic-replay/run-in-ci.md)
 *   <BranchStatesDiagram />  the states a Keploy branch moves through
 *                            (traffic-replay/review-test-changes.md)
 *
 * Both draw only what those pages say in prose.
 */

const OUTCOMES = [
  {
    x: 8,
    when: "Tests pass",
    whenLines: ["on main's tests, or with", "the approved changes"],
    then: "Step passes",
    thenLines: [],
    card: "The tests pass, on main's tests or with the Keploy branch's approved changes: the step passes.",
  },
  {
    x: 288,
    when: "Tests fail",
    whenLines: ["Keploy finds or creates", "the PR's Keploy branch"],
    then: "Step fails",
    thenLines: ["it prints the next step:", "keploy cloud triage"],
    card: "The tests fail: Keploy finds or creates the pull request's Keploy branch and fails the step. The output names the next command, keploy cloud triage.",
  },
  {
    x: 568,
    when: "Changes await approval",
    whenLines: ["the Keploy branch has", "unapproved changes"],
    then: "Step waits",
    thenLines: ["pending, 30 minutes by", "default, for an approval"],
    card: "The Keploy branch has changes waiting for approval: the step waits, up to --approval-timeout (30 minutes by default). It passes as soon as a reviewer approves, and fails at the timeout.",
  },
];

export function CiOutcomesDiagram() {
  const id = "kd-cioutcomes";
  const arrow = `${id}-arrow`;
  return (
    <div className="kd-arch">
      <svg
        className="kd-arch__wide"
        viewBox="0 0 840 336"
        role="img"
        aria-labelledby={`${id}-t ${id}-d`}
      >
        <title id={`${id}-t`}>What the CI step does on a pull request</title>
        <desc id={`${id}-d`}>
          keploy cloud replay runs on a pull request and ends one of three ways.
          If the tests pass, on main&apos;s tests or with the Keploy
          branch&apos;s approved changes, the step passes. If the tests fail,
          Keploy finds or creates the pull request&apos;s Keploy branch, fails
          the step and prints the next command, keploy cloud triage. If the
          Keploy branch has changes waiting for approval, the step waits, up to
          the approval timeout of 30 minutes by default: it passes as soon as a
          reviewer approves, and fails at the timeout.
        </desc>
        <Arrowhead id={arrow} />

        <Box
          x={288}
          y={8}
          w={264}
          h={64}
          title="keploy cloud replay"
          lines={["on a pull request"]}
          kind="keploy"
        />
        <path
          className="kd-arch__plain"
          d="M420 72 V110"
          markerEnd={`url(#${arrow})`}
        />
        <path
          className="kd-arch__plain"
          d="M420 92 H140 V110"
          markerEnd={`url(#${arrow})`}
        />
        <path
          className="kd-arch__plain"
          d="M420 92 H700 V110"
          markerEnd={`url(#${arrow})`}
        />

        {OUTCOMES.map((o) => (
          <React.Fragment key={o.when}>
            <Box
              x={o.x}
              y={114}
              w={264}
              h={92}
              title={o.when}
              lines={o.whenLines}
            />
            <path
              className="kd-arch__plain"
              d={`M${o.x + 132} 206 V232`}
              markerEnd={`url(#${arrow})`}
            />
            <Box
              x={o.x}
              y={236}
              w={264}
              h={92}
              title={o.then}
              lines={o.thenLines}
            />
          </React.Fragment>
        ))}
      </svg>

      <ol className="kd-arch__stack">
        {OUTCOMES.map((o) => (
          <li key={o.when} className="kd-arch__card">
            <strong>{o.then}</strong>
            <span>{o.card}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function BranchStatesDiagram() {
  const id = "kd-branchstates";
  const arrow = `${id}-arrow`;
  return (
    <div className="kd-arch">
      <svg
        className="kd-arch__wide"
        viewBox="0 0 840 210"
        role="img"
        aria-labelledby={`${id}-t ${id}-d`}
      >
        <title id={`${id}-t`}>The states of a Keploy branch</title>
        <desc id={`${id}-d`}>
          A Keploy branch is open from the first time a pull request&apos;s run
          fails. It then has a review requested, and the review ends as approved
          or changes requested. Finally the branch is merged or closed.
        </desc>
        <Arrowhead id={arrow} />

        <Box
          x={8}
          y={61}
          w={150}
          h={88}
          title="Open"
          lines={["created when a", "PR run first fails"]}
        />
        <Box
          x={198}
          y={61}
          w={170}
          h={88}
          title="Review requested"
          lines={["waiting on a reviewer"]}
        />
        <Zone x={408} y={8} w={212} h={194} label="Reviewed" kind="inner" />
        <Box x={424} y={46} w={180} h={64} title="Approved" />
        <Box x={424} y={124} w={180} h={64} title="Changes requested" />
        <Zone x={660} y={8} w={172} h={194} label="Finally" kind="inner" />
        <Box x={676} y={46} w={140} h={64} title="Merged" kind="keploy" />
        <Box x={676} y={124} w={140} h={64} title="Closed" />

        {["M158 105 H194", "M368 105 H404", "M620 105 H656"].map((d) => (
          <path
            key={d}
            className="kd-arch__plain"
            d={d}
            markerEnd={`url(#${arrow})`}
          />
        ))}
      </svg>

      <ol className="kd-arch__stack">
        <li className="kd-arch__card">
          <strong>1. Open</strong>
          <span>
            Keploy creates the branch the first time a pull request&apos;s run
            fails.
          </span>
        </li>
        <li className="kd-arch__card">
          <strong>2. Review requested</strong>
          <span>The branch waits on a reviewer.</span>
        </li>
        <li className="kd-arch__card">
          <strong>3. Approved or changes requested</strong>
          <span>The review ends one of these two ways.</span>
        </li>
        <li className="kd-arch__card">
          <strong>4. Merged or closed</strong>
          <span>The branch ends merged into main&apos;s tests, or closed.</span>
        </li>
      </ol>
    </div>
  );
}
