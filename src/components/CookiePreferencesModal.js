import React, {useEffect, useRef, useState} from "react";
import {
  DO_NOT_SELL_SHARE_COOKIE_NAME,
  DO_NOT_SELL_SHARE_COOKIE_VALUE,
  getDefaultModalChoices,
  hasDoNotSellOrShareCookie,
  isGlobalPrivacyControlEnabled,
  readStoredConsent,
} from "../cookieConsent/cookieConsent";
import "./CookieConsent.css";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

const COOKIE_CATEGORIES = [
  {
    id: "necessary",
    title: "Necessary",
    description:
      "Required for core documentation functionality, theme and install-tab preferences, local search history, and storing your cookie consent choice.",
    tools: [
      "cookieConsent (localStorage, 12 months) — stores your selected cookie preferences shared across keploy.io and keploy.io/docs",
      "keploy_do_not_sell_share (cookie, 12 months, .keploy.io) — stores your Do Not Sell or Share opt-out on Keploy docs and shares it with supporting Keploy web properties",
      "theme (localStorage) — remembers your light or dark mode preference",
      "docusaurus.tab.* (localStorage, e.g. install-os, linux-method, macos-method, windows-method, run-where, interface) — remembers your selected documentation tabs",
      "keploy.platform and keploy.interface.* (localStorage) — remembers your selected platform and interface mode in documentation",
      "docs-preferred-version-default (localStorage) — remembers the documentation version you selected",
      "__DOCSEARCH_RECENT_SEARCHES__* and __DOCSEARCH_FAVORITE_SEARCHES__* (localStorage) — store your recent and saved documentation searches locally in your browser",
    ],
    isNecessary: true,
  },
  {
    id: "analytics",
    title: "Analytics",
    description:
      "Helps us understand how visitors use keploy.io and keploy.io/docs and improve documentation.",
    tools: [
      "Google Analytics (G-LLS95VWZPC and G-TLL6DW2H6N) — documentation traffic and event measurement with Consent Mode and Restricted Data Processing on, and ad personalization off",
      "Keploy Session Telemetry (telemetry.keploy.io) — first-party session analytics (daily localStorage dedup flag)",
      "Microsoft Clarity — session heatmaps and interaction analytics (loads after engagement)",
      "On keploy.io, this category also covers Convert (A/B testing) and Keploy UI capture (masked session recording)",
    ],
  },
  {
    id: "marketing",
    title: "Marketing",
    description:
      "Used for advertising measurement, retargeting, and referral journey attribution.",
    tools: [
      "Meta Pixel — advertising measurement on keploy.io with Limited Data Use (LDU) enabled",
      "LinkedIn Insight Tag — advertising measurement and LinkedIn retargeting",
      "Apollo — company and visitor identification (loads after engagement)",
      "On keploy.io, this category also covers RB2B and Vector (visitor identification)",
    ],
  },
  {
    id: "functional",
    title: "Functional",
    description:
      "Enables optional interactive features such as live support chat inside documentation.",
    tools: [
      "Chatwoot (chatwoot.keploy.io) — support chat widget (loads on click, key, or tap)",
      "On keploy.io, this category also covers Google Reader Revenue Manager and Storylane interactive demos",
    ],
  },
];

export default function CookiePreferencesModal({
  gpcEnabled,
  doNotSellActive,
  onClose,
  onAcceptAll,
  onRejectAll,
  onSavePreferences,
}) {
  const isGpcActive =
    gpcEnabled !== undefined ? gpcEnabled : isGlobalPrivacyControlEnabled();
  const isDnsActive =
    doNotSellActive !== undefined
      ? doNotSellActive
      : hasDoNotSellOrShareCookie();
  const [choices, setChoices] = useState(() =>
    getDefaultModalChoices(
      readStoredConsent(),
      {globalPrivacyControl: isGpcActive},
      isDnsActive
        ? `${DO_NOT_SELL_SHARE_COOKIE_NAME}=${DO_NOT_SELL_SHARE_COOKIE_VALUE}`
        : ""
    )
  );
  const modalRef = useRef(null);
  const closeButtonRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused =
      typeof document !== "undefined" ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;
      const modal = modalRef.current;
      if (!modal) return;

      const focusables = Array.from(
        modal.querySelectorAll(FOCUSABLE_SELECTOR)
      ).filter((el) => el instanceof HTMLElement && el.offsetParent !== null);

      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (!modal.contains(active) || active === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!modal.contains(active) || active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (
        previouslyFocused instanceof HTMLElement &&
        previouslyFocused.isConnected
      ) {
        previouslyFocused.focus();
      }
    };
  }, []);

  const handleToggle = (category) => {
    if (category === "marketing" && isGpcActive) {
      return;
    }
    setChoices((prev) => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  return (
    <div
      className="kcc-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="kcc-modal-title"
        data-testid="cookie-preferences-modal"
        className="kcc-modal"
      >
        <div className="kcc-modal__header">
          <h2 id="kcc-modal-title" className="kcc-modal__title">
            Customize Consent Preferences
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="kcc-modal__close"
            aria-label="Close cookie preferences"
            onClick={onClose}
          >
            &times;
          </button>
        </div>

        <div className="kcc-modal__body">
          <div className="kcc-modal__intro">
            <p>
              We use cookies and similar tools to run our documentation and
              measure how it is used. Optional Analytics, Marketing, and
              Functional tools are only loaded after you grant consent.
            </p>
            <p>
              Your choice applies across both keploy.io and keploy.io/docs. See
              our{" "}
              <a
                href="https://keploy.io/legal/cookie-policy"
                className="kcc-link"
              >
                Cookie Policy
              </a>{" "}
              and{" "}
              <a
                href="https://keploy.io/legal/privacy-policy"
                className="kcc-link"
              >
                Privacy Policy
              </a>{" "}
              for details.
            </p>
            {isGpcActive && (
              <p
                data-testid="cookie-modal-gpc-notice"
                className="kcc-gpc-notice"
              >
                Your browser is sending a Global Privacy Control (GPC) signal.
                Keploy honours GPC as an opt-out of sale or sharing, so
                Marketing and advertising tags stay off.
              </p>
            )}
            {!isGpcActive && isDnsActive && (
              <p
                data-testid="cookie-modal-dns-notice"
                className="kcc-gpc-notice"
              >
                Your Do Not Sell or Share My Personal Information opt-out is
                active on Keploy docs (and shared via cookie with other Keploy
                web properties that support it), so Marketing and advertising
                tags stay off unless you explicitly re-enable Marketing below.
              </p>
            )}
          </div>

          {COOKIE_CATEGORIES.map((category) => {
            const blockedByGpc = category.id === "marketing" && isGpcActive;
            const isChecked = blockedByGpc
              ? false
              : Boolean(choices[category.id]);
            return (
              <section
                key={category.id}
                data-testid={`cookie-category-${category.id}`}
                className="kcc-category"
              >
                <div className="kcc-category__header">
                  <h3 className="kcc-category__name">{category.title}</h3>
                  {category.isNecessary ? (
                    <span className="kcc-category__badge">Always Active</span>
                  ) : (
                    <div className="kcc-category__controls">
                      {blockedByGpc && (
                        <span
                          data-testid="cookie-marketing-gpc-badge"
                          className="kcc-category__gpc-badge"
                        >
                          Opted out via GPC
                        </span>
                      )}
                      {!blockedByGpc &&
                        category.id === "marketing" &&
                        isDnsActive &&
                        !isChecked && (
                          <span
                            data-testid="cookie-marketing-dns-badge"
                            className="kcc-category__gpc-badge"
                          >
                            Opted out
                          </span>
                        )}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isChecked}
                        aria-disabled={blockedByGpc || undefined}
                        disabled={blockedByGpc}
                        aria-label={`Enable ${category.title} cookies`}
                        data-testid={`cookie-toggle-${category.id}`}
                        className="kcc-switch"
                        onClick={() => handleToggle(category.id)}
                      >
                        <span className="kcc-switch__thumb" />
                      </button>
                    </div>
                  )}
                </div>
                <p className="kcc-category__desc">{category.description}</p>
                <ul className="kcc-category__tools">
                  {category.tools.map((tool) => (
                    <li key={tool}>{tool}</li>
                  ))}
                </ul>
              </section>
            );
          })}

          <p
            data-testid="cookie-youtube-click-to-play-note"
            className="kcc-modal__note"
          >
            <strong>Click-to-play videos:</strong> Embedded YouTube videos
            (youtube-nocookie.com) on archived v1 pages use privacy-enhanced
            placeholders and load only when you click Play, even if optional
            cookies are off.
          </p>
        </div>

        <div className="kcc-modal__footer">
          <button
            type="button"
            className="kcc-btn kcc-btn--outline"
            onClick={onRejectAll}
          >
            Reject All
          </button>
          <button
            type="button"
            className="kcc-btn kcc-btn--secondary"
            onClick={() =>
              onSavePreferences(
                {
                  analytics: choices.analytics,
                  marketing: isGpcActive ? false : choices.marketing,
                  functional: choices.functional,
                },
                {allowClearDoNotSell: !isGpcActive && choices.marketing}
              )
            }
          >
            Save My Preferences
          </button>
          <button
            type="button"
            className="kcc-btn kcc-btn--primary"
            onClick={onAcceptAll}
          >
            Accept All
          </button>
        </div>
      </div>
    </div>
  );
}
