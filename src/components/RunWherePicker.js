import React from "react";
import Link from "@docusaurus/Link";
import {LuArrowDown, LuArrowRight, LuLaptop} from "react-icons/lu";
import {FaDocker} from "react-icons/fa";
import {SiKubernetes} from "react-icons/si";
import AgentLogos from "@site/src/components/AgentLogos";

// "Where does your app run?" picker for the top of the Record and Replay
// page. "On my machine" and "In Docker" both jump to the install step and
// select the Native or Docker tab for every OS, by writing the same
// localStorage keys Docusaurus Tabs use for their groupId (see
// server/installation.md). The storage event tells the Tabs already on the
// page to switch, the same way Docusaurus does it itself.
const METHOD_TABS = {
  native: {
    "docusaurus.tab.linux-method": "linux-native",
    "docusaurus.tab.macos-method": "macos-native",
    "docusaurus.tab.windows-method": "windows-native",
    // The record and replay steps' own "On your machine / In Docker" tabs.
    "docusaurus.tab.run-where": "native",
  },
  docker: {
    "docusaurus.tab.linux-method": "docker-linux",
    "docusaurus.tab.macos-method": "docker-mac",
    "docusaurus.tab.windows-method": "docker-windows",
    "docusaurus.tab.run-where": "docker",
  },
};

function preferMethod(method) {
  try {
    const storage = window.localStorage;
    Object.entries(METHOD_TABS[method]).forEach(([key, value]) => {
      const oldValue = storage.getItem(key);
      storage.setItem(key, value);
      const event = document.createEvent("StorageEvent");
      event.initStorageEvent(
        "storage",
        false,
        false,
        key,
        oldValue,
        value,
        window.location.href,
        storage
      );
      window.dispatchEvent(event);
    });
  } catch (e) {
    // Storage blocked: the install step keeps its default tab.
  }
}

export const preferDocker = () => preferMethod("docker");
export const preferNative = () => preferMethod("native");

const OPTIONS = [
  {
    key: "machine",
    Icon: LuLaptop,
    title: "On my machine",
    description: "Linux, macOS or Windows, with no VM and no Docker.",
    action: "Install below",
    href: "#install",
    onClick: preferNative,
  },
  {
    key: "docker",
    Icon: FaDocker,
    title: "In Docker",
    description: "Keploy runs as a container next to your app.",
    action: "Install below",
    href: "#install",
    onClick: preferDocker,
  },
  {
    key: "k8s",
    Icon: SiKubernetes,
    title: "On Kubernetes",
    description: "Record live traffic from your cluster.",
    action: "Traffic Replay quickstart",
    href: "/docs/traffic-replay/quickstart/kubernetes/",
    away: true,
  },
];

export default function RunWherePicker() {
  return (
    <nav aria-labelledby="run-where-q" className="run-where not-prose">
      <p id="run-where-q" className="run-where__q">
        Where does your app run?
      </p>
      <div className="run-where__grid">
        {OPTIONS.map(
          ({key, Icon, title, description, action, href, onClick, away}) => {
            const Arrow = away ? LuArrowRight : LuArrowDown;
            return (
              <Link
                key={key}
                to={href}
                onClick={onClick}
                className="run-where__card"
              >
                <span className="run-where__title">
                  <Icon aria-hidden="true" className="run-where__icon" />
                  {title}
                </span>
                <span className="run-where__desc">{description}</span>
                <span className="run-where__action">
                  {action}
                  <Arrow aria-hidden="true" />
                </span>
              </Link>
            );
          }
        )}
      </div>
      <Link
        to="/docs/running-keploy/use-with-ai-agents/"
        className="run-where__agent"
      >
        <AgentLogos />
        <span>
          Using a coding agent?{" "}
          <strong>Let it record and replay for you</strong>
        </span>
        <LuArrowRight aria-hidden="true" className="run-where__agent-arrow" />
      </Link>
    </nav>
  );
}
