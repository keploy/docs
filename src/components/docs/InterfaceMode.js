import React, {useEffect, useSyncExternalStore} from "react";
import {useHistory, useLocation} from "@docusaurus/router";

/*
 * One CLI / Console choice for a whole page, instead of a tab bar on every
 * step. A page opts in with `interface_switch: true` in its front matter; the
 * DocItem then shows <InterfaceSwitch /> once, and the page marks the parts
 * that differ:
 *
 *   <CLI>
 *   ...steps with the keploy CLI...
 *   </CLI>
 *
 *   <Console>
 *   ...the same steps in the Keploy Console...
 *   </Console>
 *
 * Everything else, headings included, is shared, so the table of contents is
 * the same in both modes. The choice is remembered across pages (the storage
 * key the old `groupId="interface"` tabs used, so a reader's earlier pick
 * carries over) and mirrored in `?interface=` so a link opens the same view.
 */

const MODES = [
  {value: "cli", label: "CLI", icon: "terminal"},
  {value: "console", label: "Console", icon: "window"},
];

function Icon({name}) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
      className="kd-iface-switch__icon"
    >
      {name === "terminal" ? (
        <path d="M3 4.5 6.5 8 3 11.5M8 11.5h5" />
      ) : (
        <>
          <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="1.75" />
          <path d="M1.75 6h12.5" />
        </>
      )}
    </svg>
  );
}
const DEFAULT = "cli";
const STORAGE_KEY = "docusaurus.tab.interface";
const PARAM = "interface";

const isMode = (v) => MODES.some((m) => m.value === v);

let current = null;
const listeners = new Set();

function readStored() {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return isMode(v) ? v : null;
  } catch {
    return null;
  }
}

function readParam(search) {
  const v = new URLSearchParams(search).get(PARAM);
  return isMode(v) ? v : null;
}

function getSnapshot() {
  if (current === null) {
    current = readParam(window.location.search) || readStored() || DEFAULT;
  }
  return current;
}

// Saves the choice even when it's already the one shown: a ?interface= link
// sets the first value without saving it, and the reader's next page (or a
// reload) must still open in that mode.
function setCurrent(mode) {
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Storage can be blocked; the choice still holds for this visit.
  }
  if (mode === current) {
    return;
  }
  current = mode;
  listeners.forEach((l) => l());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// The static HTML always renders the default; the reader's choice applies
// right after hydration.
export function useInterfaceMode() {
  return useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT);
}

export function InterfaceSwitch() {
  const mode = useInterfaceMode();
  const history = useHistory();
  const location = useLocation();

  // A link that carries ?interface= wins over the stored choice.
  useEffect(() => {
    const fromUrl = readParam(location.search);
    if (fromUrl) {
      setCurrent(fromUrl);
    }
  }, [location.search]);

  const choose = (value) => {
    setCurrent(value);
    const params = new URLSearchParams(location.search);
    params.set(PARAM, value);
    history.replace({...location, search: `?${params.toString()}`});
  };

  return (
    <div
      className="kd-iface-switch"
      role="group"
      aria-label="Show the steps for the CLI or the Console"
    >
      <span className="kd-iface-switch__label">Show steps for</span>
      <div className="kd-iface-switch__buttons">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={mode === m.value}
            className="kd-iface-switch__button"
            onClick={() => choose(m.value)}
          >
            <Icon name={m.icon} />
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Only({mode, children}) {
  const active = useInterfaceMode();
  return (
    <div className="kd-iface" data-mode={mode} hidden={active !== mode}>
      {children}
    </div>
  );
}

export function CLI({children}) {
  return <Only mode="cli">{children}</Only>;
}

export function Console({children}) {
  return <Only mode="console">{children}</Only>;
}
