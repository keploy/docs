import React, {useEffect, useState} from "react";
import {
  getDefaultModalChoices,
  readStoredConsent,
} from "../cookieConsent/cookieConsent";
import "./CookieConsent.css";

const COOKIE_CATEGORIES = [
  {
    id: "necessary",
    title: "Necessary",
    description:
      "Required for core documentation functionality, theme state, and storing your cookie consent preferences.",
    tools: [
      "cookieConsent (localStorage, 12 months) — stores your selected cookie preferences shared across keploy.io and keploy.io/docs",
    ],
    isNecessary: true,
  },
  {
    id: "analytics",
    title: "Analytics",
    description:
      "Helps us understand how visitors use keploy.io/docs and improve documentation.",
    tools: [
      "Google Analytics (G-LLS95VWZPC and G-TLL6DW2H6N) — documentation traffic and event measurement with IP anonymization",
      "Keploy Session Telemetry (telemetry.keploy.io) — first-party session analytics (daily localStorage dedup flag)",
      "Microsoft Clarity — session heatmaps and interaction analytics (loads after engagement)",
    ],
  },
  {
    id: "marketing",
    title: "Marketing",
    description:
      "Used for advertising measurement, retargeting, and referral journey attribution.",
    tools: [
      "Meta Pixel — advertising measurement and retargeting on keploy.io",
      "LinkedIn Insight Tag — advertising measurement and LinkedIn retargeting",
      "Apollo — company and visitor identification (loads after engagement)",
    ],
  },
  {
    id: "functional",
    title: "Functional",
    description:
      "Enables optional interactive features such as live support chat inside documentation.",
    tools: [
      "Chatwoot (chatwoot.keploy.io) — support chat widget (loads on click, key, or tap)",
      "YouTube (youtube-nocookie.com) — archived v1 videos use privacy-enhanced click-to-load embeds and load only when you click Play",
    ],
  },
];

export default function CookiePreferencesModal({
  onClose,
  onAcceptAll,
  onRejectAll,
  onSavePreferences,
}) {
  const [choices, setChoices] = useState(() =>
    getDefaultModalChoices(readStoredConsent())
  );

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleToggle = (category) => {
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
          </div>

          {COOKIE_CATEGORIES.map((category) => (
            <section key={category.id} className="kcc-category">
              <div className="kcc-category__header">
                <h3 className="kcc-category__name">{category.title}</h3>
                {category.isNecessary ? (
                  <span className="kcc-category__badge">Always Active</span>
                ) : (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(choices[category.id])}
                    aria-label={`Enable ${category.title} cookies`}
                    data-testid={`cookie-toggle-${category.id}`}
                    className="kcc-switch"
                    onClick={() => handleToggle(category.id)}
                  >
                    <span className="kcc-switch__thumb" />
                  </button>
                )}
              </div>
              <p className="kcc-category__desc">{category.description}</p>
              <ul className="kcc-category__tools">
                {category.tools.map((tool) => (
                  <li key={tool}>{tool}</li>
                ))}
              </ul>
            </section>
          ))}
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
              onSavePreferences({
                analytics: choices.analytics,
                marketing: choices.marketing,
                functional: choices.functional,
              })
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
