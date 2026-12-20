import React, {useEffect, useId, useState} from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";
import useBaseUrl from "@docusaurus/useBaseUrl";
import screenshotSizes from "./screenshotSizes.json";
import {syncToc} from "./tocSync";
import {LuChevronDown, LuClock} from "react-icons/lu";

/*
 * Building blocks for doc pages. They are registered globally in
 * src/theme/MDXComponents.js, so a page uses them without importing:
 *
 *   <Steps>                       numbered steps; each `### Heading` inside
 *   ### Install the proxy         is one step
 *   ...
 *   </Steps>
 *
 *   <CardGrid>
 *     <Card title="Quickstart" href="/integration-testing/quickstart/">
 *       Connect a cluster and record your first tests.
 *     </Card>
 *   </CardGrid>
 *
 *   <Lifecycle steps={[{title, text}, ...]} />   a left-to-right flow
 */

export function Steps({children}) {
  // Number this page's steps in the "On this page" list too.
  useEffect(() => {
    syncToc();
  }, []);
  return <div className="kd-steps">{children}</div>;
}

export function CardGrid({children, cols = 2}) {
  return (
    <div className={clsx("kd-card-grid", `kd-card-grid--${cols}`)}>
      {children}
    </div>
  );
}

export function Card({title, href, badge, icon, children}) {
  const body = (
    <>
      <div className="kd-card__head">
        {icon ? <span className="kd-card__icon">{icon}</span> : null}
        <span className="kd-card__title">{title}</span>
        {badge ? <span className="kd-badge">{badge}</span> : null}
      </div>
      {children ? <div className="kd-card__body">{children}</div> : null}
    </>
  );
  if (!href) {
    return <div className="kd-card kd-card--static">{body}</div>;
  }
  return (
    <Link className="kd-card" to={href}>
      {body}
      <span className="kd-card__arrow" aria-hidden="true">
        →
      </span>
    </Link>
  );
}

// Marks a feature that only one plan includes, e.g. <Enterprise />.
export function Enterprise({label = "Enterprise"}) {
  return <span className="kd-badge">{label}</span>;
}

export function Lifecycle({steps}) {
  return (
    <ol className="kd-lifecycle">
      {steps.map((s, i) => (
        <li key={s.title} className="kd-lifecycle__step">
          <span className="kd-lifecycle__num">{i + 1}</span>
          <span className="kd-lifecycle__title">{s.title}</span>
          {s.text ? <span className="kd-lifecycle__text">{s.text}</span> : null}
        </li>
      ))}
    </ol>
  );
}

/*
 *   <Screenshot src="/img/..." alt="..." caption="..." />
 *   A bordered Console screenshot with an optional caption.
 */
export function Screenshot({src, alt, caption, width}) {
  const url = useBaseUrl(src);
  // The image's own pixel size, so the browser reserves its space before a
  // lazy image loads (no layout shift; anchor jumps land where they should).
  // Regenerate screenshotSizes.json when you add or replace a screenshot.
  const [w, h] = screenshotSizes[src] || [];
  return (
    <figure className={clsx("kd-shot", width && "kd-shot--narrow")}>
      <img
        src={url}
        alt={alt}
        width={w}
        height={h}
        loading="lazy"
        style={width ? {maxWidth: `${width}px`} : undefined}
      />
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

/*
 *   <QuickstartSummary time="About 15 minutes" needs={<>kubectl, ...</>}
 *     done={<>...</>} />
 *   Under a quickstart's title: a one-line dropdown that shows what the
 *   quickstart costs, and opens to what you need and how you know you are
 *   done. Leave `time` out when no timed run backs a number.
 */
export function QuickstartSummary({time, needs, done}) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <div className={clsx("kd-qs-summary", open && "is-open")}>
      <button
        type="button"
        className="kd-qs-summary__bar"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen(!open)}
        // A double or triple click toggles twice; it shouldn't also select
        // the text around the button.
        onMouseDown={(e) => {
          if (e.detail > 1) e.preventDefault();
        }}
      >
        {time ? (
          <span className="kd-qs-summary__time">
            <LuClock aria-hidden="true" />
            {time}
          </span>
        ) : null}
        <span className="kd-qs-summary__label">
          What you need, and how you know you're done
        </span>
        <LuChevronDown className="kd-qs-summary__chevron" aria-hidden="true" />
      </button>
      {/* The panel slides open by growing its grid row from 0fr to 1fr, so
          it animates both ways at its real height. Closed, it's inert: its
          link can't be tabbed to. */}
      <div
        id={bodyId}
        className="kd-qs-summary__panel"
        aria-hidden={!open}
        inert={open ? undefined : ""}
      >
        <div className="kd-qs-summary__clip">
          <dl className="kd-qs-summary__body">
            {needs ? (
              <div className="kd-qs-summary__row">
                <dt>You need</dt>
                <dd>{needs}</dd>
              </div>
            ) : null}
            {done ? (
              <div className="kd-qs-summary__row">
                <dt>Done when</dt>
                <dd>{done}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      </div>
    </div>
  );
}

export {Architecture} from "./Architecture";
export {
  InterfaceSwitch,
  CLI,
  Console,
  VSCode,
  TestSuite,
  RunningApp,
} from "./InterfaceMode";
export {MockerArchitecture} from "./MockerArchitecture";
export {RecordReplayDiagram} from "./RecordReplayDiagram";
export {
  ConnectDiagram,
  CaptureModesDiagram,
  AutoReplayTimeline,
} from "./TrafficReplayDiagrams";
export {CaptureFlowDiagram} from "./CaptureFlowDiagram";
export {CiOutcomesDiagram, BranchStatesDiagram} from "./ReviewDiagrams";
export {PlatformPicker, Platform} from "./Platform";
export {AgentPrompt} from "./AgentPrompt";
