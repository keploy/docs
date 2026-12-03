import React, {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";
import {useHistory, useLocation} from "@docusaurus/router";
import {syncToc} from "./tocSync";

/*
 * One interface choice for a whole page, instead of a tab bar on every step.
 * A page opts in through its front matter:
 *
 *   interface_switch: true        CLI / Console   (Traffic Replay)
 *   interface_switch: vscode      CLI / VS Code   (Universal Mocker)
 *   interface_switch: paths       API Testing, Mocks & Service Virtualization
 *                                 / Record my running app
 *                                 (the VS Code quickstart)
 *
 * The DocItem then shows <InterfaceSwitch /> once, under the title, and the
 * page marks the parts that differ:
 *
 *   <CLI> ...steps with the keploy CLI... </CLI>
 *   <Console> ...the same steps in the Keploy Console... </Console>
 *   <VSCode> ...the same steps in the VS Code extension... </VSCode>
 *   <TestSuite> ...steps to mock a test suite... </TestSuite>
 *   <RunningApp> ...steps to record a running app... </RunningApp>
 *
 * Everything else, headings included, is shared, so the table of contents is
 * the same in every mode. Each set remembers the reader's choice across
 * pages (the CLI / Console set keeps the storage key the old
 * `groupId="interface"` tabs used) and mirrors it in `?interface=` so a link
 * opens the same view.
 */

const SETS = {
  console: {
    storageKey: "docusaurus.tab.interface",
    label: "Show the steps for the CLI or the Console",
    modes: [
      {value: "cli", label: "CLI", icon: "terminal"},
      {value: "console", label: "Console", icon: "window"},
    ],
  },
  vscode: {
    storageKey: "keploy.interface.vscode",
    label: "Show the steps for the CLI or VS Code",
    modes: [
      {value: "cli", label: "CLI", icon: "terminal"},
      {value: "vscode", label: "VS Code", icon: "editor"},
    ],
  },
  paths: {
    storageKey: "keploy.interface.paths",
    label: "Choose what to record: your test suite or your running app",
    modes: [
      {
        value: "tests",
        label: "API Testing, Mocks & Service Virtualization",
        icon: "check",
      },
      {value: "app", label: "Record my running app", icon: "play"},
    ],
  },
};

const PARAM = "interface";

// Front matter value -> set name. `true` keeps the original CLI / Console.
export function interfaceSetFrom(frontMatterValue) {
  if (frontMatterValue === true || frontMatterValue === "console") {
    return "console";
  }
  if (frontMatterValue === "vscode") {
    return "vscode";
  }
  if (frontMatterValue === "paths") {
    return "paths";
  }
  return null;
}

const InterfaceSetContext = createContext("console");

export function InterfaceSetProvider({set, children}) {
  return (
    <InterfaceSetContext.Provider value={set}>
      {children}
    </InterfaceSetContext.Provider>
  );
}

function Icon({name}) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
      className="kd-iface-switch__icon"
    >
      {name === "terminal" && <path d="M3 4.5 6.5 8 3 11.5M8 11.5h5" />}
      {name === "window" && (
        <>
          <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="1.75" />
          <path d="M1.75 6h12.5" />
        </>
      )}
      {name === "check" && <path d="M2.5 8.5 6 12l7.5-8" />}
      {name === "play" && <path d="M5 3.25v9.5L12.5 8z" />}
      {name === "editor" && (
        <path d="M11 2.5 5.5 8 11 13.5M11 2.5l3 1.5v8l-3 1.5M5.5 8 2.5 5.5M5.5 8l-3 2.5" />
      )}
    </svg>
  );
}

const isMode = (set, v) => SETS[set].modes.some((m) => m.value === v);
const defaultMode = (set) => SETS[set].modes[0].value;

const current = {};
const listeners = new Set();

function readStored(set) {
  try {
    const v = window.localStorage.getItem(SETS[set].storageKey);
    return isMode(set, v) ? v : null;
  } catch {
    return null;
  }
}

function readParam(set, search) {
  const v = new URLSearchParams(search).get(PARAM);
  return isMode(set, v) ? v : null;
}

function getMode(set) {
  if (current[set] === undefined) {
    current[set] =
      readParam(set, window.location.search) ||
      readStored(set) ||
      defaultMode(set);
  }
  return current[set];
}

// Saves the choice even when it's already the one shown: a ?interface= link
// sets the first value without saving it, and the reader's next page (or a
// reload) must still open in that mode.
function setMode(set, mode) {
  try {
    window.localStorage.setItem(SETS[set].storageKey, mode);
  } catch {
    // Storage can be blocked; the choice still holds for this visit.
  }
  if (mode === current[set]) {
    return;
  }
  current[set] = mode;
  listeners.forEach((l) => l());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// The static HTML always renders the set's first mode; the reader's choice
// applies right after hydration.
export function useInterfaceMode() {
  const set = useContext(InterfaceSetContext);
  return useSyncExternalStore(
    subscribe,
    () => getMode(set),
    () => defaultMode(set)
  );
}

export function InterfaceSwitch() {
  const set = useContext(InterfaceSetContext);
  const mode = useInterfaceMode();
  const history = useHistory();
  const location = useLocation();

  // A link that carries ?interface= wins over the stored choice.
  useEffect(() => {
    const fromUrl = readParam(set, location.search);
    if (fromUrl) {
      setMode(set, fromUrl);
    }
  }, [set, location.search]);

  // Hide "On this page" entries for the steps of the other interface.
  useEffect(() => {
    syncToc();
  }, [mode]);

  const choose = (value) => {
    setMode(set, value);
    const params = new URLSearchParams(location.search);
    params.set(PARAM, value);
    history.replace({...location, search: `?${params.toString()}`});
  };

  return (
    <div className="kd-iface-switch" role="group" aria-label={SETS[set].label}>
      <span className="kd-iface-switch__label">
        {SETS[set].prompt || "Show steps for"}
      </span>
      <div className="kd-iface-switch__buttons">
        {SETS[set].modes.map((m) => (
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

export function VSCode({children}) {
  return <Only mode="vscode">{children}</Only>;
}

export function TestSuite({children}) {
  return <Only mode="tests">{children}</Only>;
}

export function RunningApp({children}) {
  return <Only mode="app">{children}</Only>;
}
