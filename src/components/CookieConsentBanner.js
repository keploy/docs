import React, {useCallback, useEffect, useState} from "react";
import {
  CONSENT_STORAGE_KEY,
  OPEN_COOKIE_PREFERENCES_EVENT,
  hasRevokedAnyCategory,
  readStoredConsent,
  saveConsentPreferences,
  triggerRevocationReload,
} from "../cookieConsent/cookieConsent";
import CookiePreferencesModal from "./CookiePreferencesModal";
import "./CookieConsent.css";

export default function CookieConsentBanner() {
  const [showBanner, setShowBanner] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);

  useEffect(() => {
    const stored = readStoredConsent();
    if (!stored) {
      setShowBanner(true);
    }

    const handleOpenPreferences = () => {
      setShowPreferences(true);
    };

    const handleStorage = (event) => {
      if (event.key === null || event.key === CONSENT_STORAGE_KEY) {
        const next = readStoredConsent();
        setShowBanner(!next);
      }
    };

    window.addEventListener(
      OPEN_COOKIE_PREFERENCES_EVENT,
      handleOpenPreferences
    );
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(
        OPEN_COOKIE_PREFERENCES_EVENT,
        handleOpenPreferences
      );
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const persistPreferences = useCallback((choices) => {
    const previous = readStoredConsent();
    const saved = saveConsentPreferences(choices);
    setShowBanner(false);
    setShowPreferences(false);
    if (hasRevokedAnyCategory(previous, saved)) {
      triggerRevocationReload();
    }
  }, []);

  const handleAcceptAll = useCallback(() => {
    persistPreferences({
      analytics: true,
      marketing: true,
      functional: true,
    });
  }, [persistPreferences]);

  const handleRejectAll = useCallback(() => {
    persistPreferences({
      analytics: false,
      marketing: false,
      functional: false,
    });
  }, [persistPreferences]);

  if (!showBanner && !showPreferences) return null;

  return (
    <>
      {showBanner && !showPreferences && (
        <div
          role="region"
          aria-label="Cookie consent"
          data-testid="cookie-banner"
          className="kcc-banner"
        >
          <div className="kcc-banner__inner">
            <div className="kcc-banner__copy">
              <div className="kcc-banner__title">We value your privacy</div>
              <p className="kcc-banner__text">
                We use optional cookies for analytics, marketing, and support
                chat only with your consent. You can accept all, reject optional
                cookies, or customize your preferences.{" "}
                <a
                  href="https://keploy.io/legal/cookie-policy"
                  className="kcc-link"
                >
                  Cookie Policy
                </a>
                {" · "}
                <a
                  href="https://keploy.io/legal/privacy-policy"
                  className="kcc-link"
                >
                  Privacy Policy
                </a>
              </p>
            </div>
            <div className="kcc-actions">
              <button
                type="button"
                className="kcc-btn kcc-btn--outline"
                onClick={handleRejectAll}
              >
                Reject All
              </button>
              <button
                type="button"
                className="kcc-btn kcc-btn--secondary"
                onClick={() => setShowPreferences(true)}
              >
                Customize
              </button>
              <button
                type="button"
                className="kcc-btn kcc-btn--primary"
                onClick={handleAcceptAll}
              >
                Accept All
              </button>
            </div>
          </div>
        </div>
      )}

      {showPreferences && (
        <CookiePreferencesModal
          onClose={() => setShowPreferences(false)}
          onAcceptAll={handleAcceptAll}
          onRejectAll={handleRejectAll}
          onSavePreferences={persistPreferences}
        />
      )}
    </>
  );
}
