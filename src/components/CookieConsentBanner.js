import React, {useCallback, useEffect, useState} from "react";
import {
  CONSENT_CHANGE_EVENT,
  CONSENT_MODE_OPT_OUT,
  CONSENT_STORAGE_KEY,
  NOTICE_DISMISSED_STORAGE_KEY,
  OPEN_COOKIE_PREFERENCES_EVENT,
  OPT_IN_REGIONS_NONE,
  dismissCookieNotice,
  getConfiguredCookieOptInRegions,
  getConsentModeSync,
  getEffectiveConsent,
  hasRevokedAnyCategory,
  parseConsentModeCookie,
  readStoredConsent,
  resolveConsentMode,
  saveConsentPreferencesWithSync,
  shouldShowCookieBanner,
  subscribeConsentModeChange,
  triggerRevocationReload,
} from "../cookieConsent/cookieConsent";
import CookiePreferencesModal from "./CookiePreferencesModal";
import "./CookieConsent.css";

export default function CookieConsentBanner() {
  const [mode, setMode] = useState(() => getConsentModeSync());
  const [modeReady, setModeReady] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);

  useEffect(() => {
    let active = true;
    const syncState = () => {
      if (!active) return;
      setMode(getConsentModeSync());
      setShowBanner(shouldShowCookieBanner());
    };

    const hasSyncMode =
      getConfiguredCookieOptInRegions() === OPT_IN_REGIONS_NONE ||
      parseConsentModeCookie() !== null;

    if (hasSyncMode) {
      setModeReady(true);
      syncState();
    } else {
      resolveConsentMode().then((resolved) => {
        if (!active) return;
        setMode(resolved);
        setModeReady(true);
        setShowBanner(shouldShowCookieBanner());
      });
    }

    const handleOpenPreferences = () => {
      setShowPreferences(true);
    };

    const handleConsentChange = () => {
      syncState();
    };

    const handleStorage = (event) => {
      if (
        event.key === null ||
        event.key === CONSENT_STORAGE_KEY ||
        event.key === NOTICE_DISMISSED_STORAGE_KEY
      ) {
        syncState();
      }
    };

    const unsubscribeMode = subscribeConsentModeChange((nextMode) => {
      if (!active) return;
      setMode(nextMode);
      setModeReady(true);
      setShowBanner(shouldShowCookieBanner());
    });

    window.addEventListener(
      OPEN_COOKIE_PREFERENCES_EVENT,
      handleOpenPreferences
    );
    window.addEventListener(CONSENT_CHANGE_EVENT, handleConsentChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      active = false;
      unsubscribeMode();
      window.removeEventListener(
        OPEN_COOKIE_PREFERENCES_EVENT,
        handleOpenPreferences
      );
      window.removeEventListener(CONSENT_CHANGE_EVENT, handleConsentChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const persistPreferences = useCallback(async (choices) => {
    const previousEffective = getEffectiveConsent();
    setShowBanner(false);
    setShowPreferences(false);
    await saveConsentPreferencesWithSync(choices);
    const nextEffective = getEffectiveConsent();
    if (hasRevokedAnyCategory(previousEffective, nextEffective)) {
      triggerRevocationReload();
    }
  }, []);

  const handleAcceptAll = useCallback(() => {
    void persistPreferences({
      analytics: true,
      marketing: true,
      functional: true,
    });
  }, [persistPreferences]);

  const handleRejectAll = useCallback(() => {
    void persistPreferences({
      analytics: false,
      marketing: false,
      functional: false,
    });
  }, [persistPreferences]);

  const handleDismissNotice = useCallback(() => {
    dismissCookieNotice();
    setShowBanner(false);
  }, []);

  if ((!modeReady || !showBanner) && !showPreferences) return null;

  const isLegacyFailClosed = Boolean(readStoredConsent()?.legacyFailClosed);
  const isOptOutNotice = mode === CONSENT_MODE_OPT_OUT && !isLegacyFailClosed;

  return (
    <>
      {modeReady && showBanner && !showPreferences && (
        <div
          role="region"
          aria-label={isOptOutNotice ? "Cookie notice" : "Cookie consent"}
          data-testid="cookie-banner"
          className="kcc-banner"
        >
          <div className="kcc-banner__inner">
            <div className="kcc-banner__copy">
              {isOptOutNotice ? (
                <p className="kcc-banner__text">
                  We use cookies and similar tools for analytics, session
                  recording, advertising (including showing you ads on other
                  sites), and identifying visiting companies or individuals
                  across Keploy sites. You can opt out or manage your
                  preferences at any time.{" "}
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
              ) : (
                <>
                  <div className="kcc-banner__title">We value your privacy</div>
                  <p className="kcc-banner__text">
                    We use optional cookies for analytics, marketing, and
                    support chat only with your consent. You can accept all,
                    reject optional cookies, or customize your preferences.{" "}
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
                </>
              )}
            </div>
            <div className="kcc-actions">
              {isOptOutNotice ? (
                <>
                  <button
                    type="button"
                    data-testid="cookie-opt-out"
                    className="kcc-btn kcc-btn--outline"
                    onClick={handleRejectAll}
                  >
                    Opt out
                  </button>
                  <button
                    type="button"
                    data-testid="cookie-manage"
                    className="kcc-btn kcc-btn--secondary"
                    onClick={() => setShowPreferences(true)}
                  >
                    Manage
                  </button>
                  <button
                    type="button"
                    data-testid="cookie-ok"
                    className="kcc-btn kcc-btn--primary"
                    onClick={handleDismissNotice}
                  >
                    OK
                  </button>
                </>
              ) : (
                <>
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
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {showPreferences && (
        <CookiePreferencesModal
          mode={mode}
          onClose={() => setShowPreferences(false)}
          onAcceptAll={handleAcceptAll}
          onRejectAll={handleRejectAll}
          onSavePreferences={persistPreferences}
        />
      )}
    </>
  );
}
