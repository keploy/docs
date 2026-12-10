import React, {useCallback, useEffect, useRef, useState} from "react";
import {
  CONSENT_CHANGE_EVENT,
  CONSENT_STORAGE_KEY,
  OPEN_COOKIE_PREFERENCES_EVENT,
  consumeReopenAfterOptOut,
  hasDoNotSellOrShareCookie,
  hasRevokedAnyCategory,
  isGlobalPrivacyControlEnabled,
  readStoredConsent,
  saveConsentPreferences,
  triggerRevocationReload,
} from "../cookieConsent/cookieConsent";
import CookiePreferencesModal from "./CookiePreferencesModal";
import "./CookieConsent.css";

export default function CookieConsentBanner() {
  const [showBanner, setShowBanner] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [gpcEnabled, setGpcEnabled] = useState(false);
  const [doNotSellActive, setDoNotSellActive] = useState(false);
  const bannerRef = useRef(null);
  const customizeButtonRef = useRef(null);
  const restoreBannerFocusRef = useRef(false);

  useEffect(() => {
    setGpcEnabled(isGlobalPrivacyControlEnabled());
    setDoNotSellActive(hasDoNotSellOrShareCookie());
    const stored = readStoredConsent();
    if (!stored) {
      setShowBanner(true);
    }
    if (consumeReopenAfterOptOut()) {
      setShowPreferences(true);
    }

    const handleOpenPreferences = () => {
      setDoNotSellActive(hasDoNotSellOrShareCookie());
      setShowPreferences(true);
    };

    const handleConsentChange = () => {
      setDoNotSellActive(hasDoNotSellOrShareCookie());
      setShowBanner(!readStoredConsent());
    };

    const handleStorage = (event) => {
      if (event.key === null || event.key === CONSENT_STORAGE_KEY) {
        const next = readStoredConsent();
        setDoNotSellActive(hasDoNotSellOrShareCookie());
        setShowBanner(!next);
      }
    };

    window.addEventListener(
      OPEN_COOKIE_PREFERENCES_EVENT,
      handleOpenPreferences
    );
    window.addEventListener(CONSENT_CHANGE_EVENT, handleConsentChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(
        OPEN_COOKIE_PREFERENCES_EVENT,
        handleOpenPreferences
      );
      window.removeEventListener(CONSENT_CHANGE_EVENT, handleConsentChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  useEffect(() => {
    if (showBanner && !showPreferences && restoreBannerFocusRef.current) {
      restoreBannerFocusRef.current = false;
      customizeButtonRef.current?.focus();
    }
  }, [showBanner, showPreferences]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const isBannerVisible = showBanner && !showPreferences;
    if (!isBannerVisible) {
      delete root.dataset.kccBannerOpen;
      root.style.removeProperty("--kcc-banner-height");
      return;
    }

    const syncBannerHeight = () => {
      const el = bannerRef.current;
      if (!el) return;
      const height = Math.ceil(el.getBoundingClientRect().height);
      if (height > 0) {
        root.dataset.kccBannerOpen = "true";
        root.style.setProperty("--kcc-banner-height", `${height}px`);
      }
    };

    syncBannerHeight();
    const rafId =
      typeof window !== "undefined" && window.requestAnimationFrame
        ? window.requestAnimationFrame(syncBannerHeight)
        : null;

    let observer = null;
    if (typeof ResizeObserver !== "undefined" && bannerRef.current) {
      observer = new ResizeObserver(syncBannerHeight);
      observer.observe(bannerRef.current);
    }
    window.addEventListener("resize", syncBannerHeight);

    return () => {
      if (rafId !== null && window.cancelAnimationFrame) {
        window.cancelAnimationFrame(rafId);
      }
      if (observer) {
        observer.disconnect();
      }
      window.removeEventListener("resize", syncBannerHeight);
      delete root.dataset.kccBannerOpen;
      root.style.removeProperty("--kcc-banner-height");
    };
  }, [showBanner, showPreferences, gpcEnabled, doNotSellActive]);

  const handleClosePreferences = useCallback(() => {
    setShowPreferences(false);
  }, []);

  const persistPreferences = useCallback((choices, options) => {
    const previous = readStoredConsent();
    const cookieBefore =
      typeof document !== "undefined" ? document.cookie || "" : "";
    const saved = saveConsentPreferences(
      choices,
      undefined,
      new Date(),
      undefined,
      options
    );
    setDoNotSellActive(hasDoNotSellOrShareCookie());
    restoreBannerFocusRef.current = false;
    setShowBanner(false);
    setShowPreferences(false);
    if (hasRevokedAnyCategory(previous, saved, undefined, cookieBefore)) {
      triggerRevocationReload();
    }
  }, []);

  const handleAcceptAll = useCallback(() => {
    persistPreferences({
      analytics: true,
      marketing:
        !isGlobalPrivacyControlEnabled() && !hasDoNotSellOrShareCookie(),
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
          ref={bannerRef}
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
                {gpcEnabled && (
                  <span data-testid="cookie-banner-gpc-notice">
                    Global Privacy Control (GPC) detected — marketing and
                    advertising tags stay off.{" "}
                  </span>
                )}
                {!gpcEnabled && doNotSellActive && (
                  <span data-testid="cookie-banner-dns-notice">
                    Your Do Not Sell or Share opt-out is active on Keploy docs —
                    marketing and advertising tags stay off.{" "}
                  </span>
                )}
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
                ref={customizeButtonRef}
                type="button"
                className="kcc-btn kcc-btn--secondary"
                onClick={() => {
                  restoreBannerFocusRef.current = true;
                  setShowPreferences(true);
                }}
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
          gpcEnabled={gpcEnabled}
          doNotSellActive={doNotSellActive}
          onClose={handleClosePreferences}
          onAcceptAll={handleAcceptAll}
          onRejectAll={handleRejectAll}
          onSavePreferences={persistPreferences}
        />
      )}
    </>
  );
}
