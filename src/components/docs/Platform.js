import React, {useEffect, useSyncExternalStore} from "react";
import {useHistory, useLocation} from "@docusaurus/router";
import {syncToc} from "./tocSync";

/*
 * One platform choice for a whole page: the reader's OS, and whether Keploy
 * runs their app natively, in Docker, or (on Windows) in WSL.
 *
 *   <PlatformPicker />                       the two rows of choices
 *   <Platform os="macos,linux"> ... </Platform>
 *   <Platform os="windows" run="wsl"> ... </Platform>
 *   <Platform run="docker"> ... </Platform>
 *
 * A <Platform> block shows only when the choice matches every attribute it
 * sets (each takes a comma list). Headings inside a hidden block drop out of
 * "On this page", as they do for <CLI> / <Console>. The choice is kept across
 * pages and mirrored in ?platform=macos-native, so a link opens the same view.
 */

export const OSES = [
  {value: "macos", label: "macOS", note: "13 or later"},
  {value: "linux", label: "Linux", note: "kernel 5.10+"},
  {value: "windows", label: "Windows", note: "x86-64"},
];

const RUNS = {
  native: {label: "Natively", note: "no Docker, no VM"},
  docker: {label: "In Docker", note: "your app in a container"},
  wsl: {label: "In WSL", note: "a Linux shell on Windows"},
};

const RUNS_FOR = {
  macos: ["native", "docker"],
  linux: ["native", "docker"],
  windows: ["native", "wsl", "docker"],
};

const STORAGE_KEY = "keploy.platform";
const PARAM = "platform";
const DEFAULT = {os: "macos", run: "native"};

function parse(value) {
  if (typeof value !== "string") {
    return null;
  }
  const [os, run] = value.split("-");
  if (!RUNS_FOR[os] || !RUNS_FOR[os].includes(run)) {
    return null;
  }
  return {os, run};
}

const key = (p) => `${p.os}-${p.run}`;

function detectOs() {
  try {
    const nav = window.navigator;
    const p = (
      (nav.userAgentData && nav.userAgentData.platform) ||
      nav.platform ||
      nav.userAgent ||
      ""
    ).toLowerCase();
    if (p.includes("win")) return "windows";
    if (p.includes("mac")) return "macos";
    if (p.includes("linux") || p.includes("x11")) return "linux";
  } catch {
    // fall through
  }
  return DEFAULT.os;
}

let current;
const listeners = new Set();

function read() {
  if (current) {
    return current;
  }
  let stored = null;
  try {
    stored = parse(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    stored = null;
  }
  current = parse(new URLSearchParams(window.location.search).get(PARAM)) ||
    stored || {os: detectOs(), run: "native"};
  return current;
}

function write(next) {
  try {
    window.localStorage.setItem(STORAGE_KEY, key(next));
  } catch {
    // Storage can be blocked; the choice still holds for this visit.
  }
  if (current && key(current) === key(next)) {
    return;
  }
  current = next;
  listeners.forEach((l) => l());
}

function subscribe(l) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// Static HTML renders the default; the reader's choice applies on hydration.
let snapshotKey = key(DEFAULT);
let snapshot = DEFAULT;
function getSnapshot() {
  const p = read();
  if (key(p) !== snapshotKey) {
    snapshotKey = key(p);
    snapshot = p;
  }
  return snapshot;
}

export function usePlatform() {
  return useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT);
}

export function PlatformPicker({title = "Your platform"}) {
  const platform = usePlatform();
  const history = useHistory();
  const location = useLocation();

  useEffect(() => {
    const fromUrl = parse(new URLSearchParams(location.search).get(PARAM));
    if (fromUrl) {
      write(fromUrl);
    }
  }, [location.search]);

  useEffect(() => {
    syncToc();
  }, [platform.os, platform.run]);

  const choose = (next) => {
    write(next);
    const params = new URLSearchParams(location.search);
    params.set(PARAM, key(next));
    history.replace({...location, search: `?${params.toString()}`});
  };

  const pickOs = (os) =>
    choose({
      os,
      run: RUNS_FOR[os].includes(platform.run) ? platform.run : "native",
    });

  return (
    <div className="kd-platform not-prose" role="group" aria-label={title}>
      <div className="kd-platform__row">
        <span className="kd-platform__label">Your OS</span>
        <div className="kd-platform__options">
          {OSES.map((o) => (
            <button
              key={o.value}
              type="button"
              className="kd-platform__option"
              aria-pressed={platform.os === o.value}
              onClick={() => pickOs(o.value)}
            >
              <span className="kd-platform__name">{o.label}</span>
              <span className="kd-platform__note">{o.note}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="kd-platform__row">
        <span className="kd-platform__label">Run your app</span>
        <div className="kd-platform__options">
          {RUNS_FOR[platform.os].map((r) => (
            <button
              key={r}
              type="button"
              className="kd-platform__option"
              aria-pressed={platform.run === r}
              onClick={() => choose({os: platform.os, run: r})}
            >
              <span className="kd-platform__name">{RUNS[r].label}</span>
              <span className="kd-platform__note">{RUNS[r].note}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const list = (v) =>
  v === undefined
    ? null
    : String(v)
        .split(",")
        .map((s) => s.trim());

export function Platform({os, run, children}) {
  const platform = usePlatform();
  const oses = list(os);
  const runs = list(run);
  const shown =
    (!oses || oses.includes(platform.os)) &&
    (!runs || runs.includes(platform.run));
  return (
    <div className="kd-iface kd-platform-block" hidden={!shown}>
      {children}
    </div>
  );
}
