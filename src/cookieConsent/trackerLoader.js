// Consent-gated loader for optional analytics, marketing, and functional
// scripts on keploy.io/docs.
//
// Nothing in this module loads until localStorage["cookieConsent"] grants the
// matching v1 category:
//   - analytics:  Google Analytics (G-LLS95VWZPC + G-TLL6DW2H6N),
//                 Keploy Session Telemetry (telemetry.keploy.io/sessions/sdk.js),
//                 and Microsoft Clarity (/docs/scripts/clarity.js)
//   - marketing:  Meta Pixel (2006330080011702, keploy.io hostname only),
//                 LinkedIn Insight Tag (LINKEDIN_PARTNER_ID), and
//                 Apollo (/docs/js/apollo-init.js)
//   - functional: Chatwoot support chat (/docs/scripts/chatwoot.js)
//
// Engagement tiers are preserved once consent is granted:
//   - GA, Keploy Session Telemetry, Meta Pixel, and LinkedIn load as soon as
//     their category is consented.
//   - Clarity and Apollo load after analytics/marketing consent + user
//     engagement (pointerdown, keydown, scroll, touchstart, or SPA navigation).
//   - Chatwoot loads after functional consent + direct engagement
//     (pointerdown, keydown, touchstart, or SPA navigation — never scroll alone).

import {
  isCategoryAllowed,
  readStoredConsent,
  subscribeConsentChange,
  triggerRevocationReload,
} from "./cookieConsent.js";

const META_PIXEL_ID = "2006330080011702";
const DEFAULT_GA_TRACKING_IDS = ["G-LLS95VWZPC", "G-TLL6DW2H6N"];
const KEPLOY_HOST_RE = /^(www\.)?keploy\.io$/;

const SCROLL_ENGAGEMENT_EVENTS = [
  "pointerdown",
  "keydown",
  "scroll",
  "touchstart",
];
const DIRECT_ENGAGEMENT_EVENTS = ["pointerdown", "keydown", "touchstart"];

const state = {
  initialized: false,
  gaTrackingIds: DEFAULT_GA_TRACKING_IDS,
  linkedinPartnerId: "",
  scrollEngaged: false,
  directEngaged: false,
  gaLoaded: false,
  gaLastMarketingAllowed: null,
  telemetryLoaded: false,
  clarityLoaded: false,
  metaPixelLoaded: false,
  linkedinLoaded: false,
  apolloLoaded: false,
  chatwootLoaded: false,
};

function isProductionBuild() {
  return process.env.NODE_ENV === "production";
}

function appendScriptOnce(id, src, attrs = {}) {
  if (typeof document === "undefined") return;
  if (id && document.getElementById(id)) return;
  const el = document.createElement("script");
  if (id) el.id = id;
  el.src = src;
  el.async = true;
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
  document.head.appendChild(el);
}

function buildGaConsentPayload(marketingAllowed) {
  const adState = marketingAllowed ? "granted" : "denied";
  return {
    ad_storage: adState,
    ad_user_data: adState,
    ad_personalization: adState,
    analytics_storage: "granted",
  };
}

function buildGaConfigParams(marketingAllowed, extra = {}) {
  return {
    ...extra,
    restricted_data_processing: true,
    allow_google_signals: marketingAllowed,
    allow_ad_personalization_signals: false,
  };
}

function loadGoogleAnalytics(prefs) {
  if (state.gaLoaded || !isProductionBuild() || typeof window === "undefined") {
    return;
  }
  const ids = state.gaTrackingIds.filter(Boolean);
  if (ids.length === 0) return;

  const marketingAllowed = isCategoryAllowed("marketing", prefs);
  state.gaLoaded = true;
  state.gaLastMarketingAllowed = marketingAllowed;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }
  window.gtag("consent", "default", buildGaConsentPayload(marketingAllowed));
  window.gtag("js", new Date());
  window.gtag("set", "restricted_data_processing", true);
  window.gtag("set", "allow_google_signals", marketingAllowed);
  window.gtag("set", "allow_ad_personalization_signals", false);
  for (const id of ids) {
    window.gtag("config", id, buildGaConfigParams(marketingAllowed));
  }
  appendScriptOnce(
    "keploy-ga-gtag",
    `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids[0])}`
  );
}

function syncGoogleAnalyticsMarketingConsent(prefs) {
  if (!state.gaLoaded || typeof window.gtag !== "function") return;
  const marketingAllowed = isCategoryAllowed("marketing", prefs);
  if (state.gaLastMarketingAllowed === marketingAllowed) return;
  state.gaLastMarketingAllowed = marketingAllowed;
  window.gtag("consent", "update", buildGaConsentPayload(marketingAllowed));
  window.gtag("set", "restricted_data_processing", true);
  window.gtag("set", "allow_google_signals", marketingAllowed);
  window.gtag("set", "allow_ad_personalization_signals", false);
  for (const id of state.gaTrackingIds.filter(Boolean)) {
    window.gtag(
      "config",
      id,
      buildGaConfigParams(marketingAllowed, {send_page_view: false})
    );
  }
}

function loadKeployTelemetry() {
  if (
    state.telemetryLoaded ||
    !isProductionBuild() ||
    typeof window === "undefined"
  ) {
    return;
  }
  state.telemetryLoaded = true;
  appendScriptOnce(
    "keploy-session-telemetry",
    "https://telemetry.keploy.io/sessions/sdk.js",
    {
      "data-endpoint": "https://telemetry.keploy.io/sessions/collect",
      "data-source": "docs",
    }
  );
}

function loadClarity() {
  if (state.clarityLoaded || typeof window === "undefined") return;
  state.clarityLoaded = true;
  appendScriptOnce("keploy-clarity-loader", "/docs/scripts/clarity.js");
}

function loadMetaPixel() {
  if (
    state.metaPixelLoaded ||
    !isProductionBuild() ||
    typeof window === "undefined"
  ) {
    return;
  }
  if (!KEPLOY_HOST_RE.test(window.location.hostname)) {
    return;
  }
  state.metaPixelLoaded = true;

  if (!window.fbq) {
    const n = function fbq() {
      if (n.callMethod) {
        n.callMethod.apply(n, arguments);
      } else {
        n.queue.push(arguments);
      }
    };
    if (!window._fbq) window._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = "2.0";
    n.queue = [];
    window.fbq = n;
  }
  appendScriptOnce(
    "meta-pixel-base",
    "https://connect.facebook.net/en_US/fbevents.js"
  );
  window.fbq("dataProcessingOptions", ["LDU"], 0, 0);
  window.fbq("init", META_PIXEL_ID);
  window.fbq("dataProcessingOptions", ["LDU"], 0, 0);
  window.fbq("track", "PageView");
}

function loadLinkedInInsightTag() {
  if (
    state.linkedinLoaded ||
    !isProductionBuild() ||
    typeof window === "undefined"
  ) {
    return;
  }
  const partnerId = state.linkedinPartnerId;
  if (!partnerId || !/^\d+$/.test(partnerId)) {
    return;
  }
  state.linkedinLoaded = true;
  window._linkedin_partner_id = partnerId;
  window._linkedin_data_partner_ids = window._linkedin_data_partner_ids || [];
  window._linkedin_data_partner_ids.push(partnerId);
  if (!window.lintrk) {
    window.lintrk = function lintrk(a, b) {
      window.lintrk.q.push([a, b]);
    };
    window.lintrk.q = [];
  }
  appendScriptOnce(
    "keploy-linkedin-insight",
    "https://snap.licdn.com/li.lms-analytics/insight.min.js"
  );
}

function loadApollo() {
  if (state.apolloLoaded || typeof window === "undefined") return;
  state.apolloLoaded = true;
  appendScriptOnce("keploy-apollo-loader", "/docs/js/apollo-init.js");
}

function loadChatwoot() {
  if (state.chatwootLoaded || typeof window === "undefined") return;
  state.chatwootLoaded = true;
  appendScriptOnce("keploy-chatwoot-loader", "/docs/scripts/chatwoot.js");
}

export function configureTrackers(customFields) {
  if (!customFields || typeof customFields !== "object") return;
  if (
    Array.isArray(customFields.gaTrackingIds) &&
    customFields.gaTrackingIds.length > 0
  ) {
    state.gaTrackingIds = customFields.gaTrackingIds;
  }
  if (typeof customFields.linkedinPartnerId === "string") {
    state.linkedinPartnerId = customFields.linkedinPartnerId;
  }
  if (state.initialized) {
    syncTrackersWithConsent();
  }
}

export function syncTrackersWithConsent(stored) {
  if (typeof window === "undefined") return false;
  const prefs = stored !== undefined ? stored : readStoredConsent();

  const hadAnalyticsRevoked =
    (state.gaLoaded || state.telemetryLoaded || state.clarityLoaded) &&
    !isCategoryAllowed("analytics", prefs);
  const hadMarketingRevoked =
    (state.metaPixelLoaded || state.linkedinLoaded || state.apolloLoaded) &&
    !isCategoryAllowed("marketing", prefs);
  const hadFunctionalRevoked =
    state.chatwootLoaded && !isCategoryAllowed("functional", prefs);

  if (hadAnalyticsRevoked || hadMarketingRevoked || hadFunctionalRevoked) {
    if (state.gaLoaded && isCategoryAllowed("analytics", prefs)) {
      syncGoogleAnalyticsMarketingConsent(prefs);
    }
    triggerRevocationReload();
    return true;
  }

  if (isCategoryAllowed("analytics", prefs)) {
    loadGoogleAnalytics(prefs);
    syncGoogleAnalyticsMarketingConsent(prefs);
    loadKeployTelemetry();
    if (state.scrollEngaged) {
      loadClarity();
    }
  }

  if (isCategoryAllowed("marketing", prefs)) {
    loadMetaPixel();
    loadLinkedInInsightTag();
    if (state.scrollEngaged) {
      loadApollo();
    }
  }

  if (isCategoryAllowed("functional", prefs) && state.directEngaged) {
    loadChatwoot();
  }

  return false;
}

function onScrollEngagement() {
  if (state.scrollEngaged) return;
  state.scrollEngaged = true;
  for (const eventName of SCROLL_ENGAGEMENT_EVENTS) {
    window.removeEventListener(eventName, onScrollEngagement);
  }
  syncTrackersWithConsent();
}

function onDirectEngagement() {
  if (state.directEngaged) return;
  state.directEngaged = true;
  for (const eventName of DIRECT_ENGAGEMENT_EVENTS) {
    window.removeEventListener(eventName, onDirectEngagement);
  }
  syncTrackersWithConsent();
}

export function initConsentTrackers() {
  if (state.initialized || typeof window === "undefined") return;
  state.initialized = true;

  for (const eventName of SCROLL_ENGAGEMENT_EVENTS) {
    window.addEventListener(eventName, onScrollEngagement, {passive: true});
  }
  for (const eventName of DIRECT_ENGAGEMENT_EVENTS) {
    window.addEventListener(eventName, onDirectEngagement, {passive: true});
  }

  subscribeConsentChange((nextPrefs, source) => {
    const hadAnalyticsRevoked =
      (state.gaLoaded || state.telemetryLoaded || state.clarityLoaded) &&
      !isCategoryAllowed("analytics", nextPrefs);
    const hadMarketingRevoked =
      (state.metaPixelLoaded || state.linkedinLoaded || state.apolloLoaded) &&
      !isCategoryAllowed("marketing", nextPrefs);
    const hadFunctionalRevoked =
      state.chatwootLoaded && !isCategoryAllowed("functional", nextPrefs);

    if (hadAnalyticsRevoked || hadMarketingRevoked || hadFunctionalRevoked) {
      if (state.gaLoaded && isCategoryAllowed("analytics", nextPrefs)) {
        syncGoogleAnalyticsMarketingConsent(nextPrefs);
      }
      triggerRevocationReload();
      return;
    }

    // Saving choices via the banner/modal is itself a direct user interaction.
    if (source === "custom") {
      state.scrollEngaged = true;
      state.directEngaged = true;
    }
    syncTrackersWithConsent(nextPrefs);
  });

  window.addEventListener("focus", () => {
    syncTrackersWithConsent();
  });
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        syncTrackersWithConsent();
      }
    });
  }

  syncTrackersWithConsent();
}

export function trackRouteChange({location, previousLocation}) {
  if (typeof window === "undefined") return;
  if (!previousLocation) {
    initConsentTrackers();
    return;
  }

  const routeChanged =
    location.pathname !== previousLocation.pathname ||
    location.search !== previousLocation.search ||
    location.hash !== previousLocation.hash;

  if (!routeChanged) return;

  // Client-side navigation is genuine user engagement.
  state.scrollEngaged = true;
  state.directEngaged = true;
  const prefs = readStoredConsent();
  if (syncTrackersWithConsent(prefs)) {
    return;
  }

  if (
    isCategoryAllowed("analytics", prefs) &&
    typeof window.gtag === "function"
  ) {
    const pagePath = `${location.pathname}${location.search || ""}${
      location.hash || ""
    }`;
    // Defer SPA page_view until after react-helmet updates document.title
    // (mirrors @docusaurus/plugin-google-gtag; facebook/docusaurus#7420).
    window.setTimeout(() => {
      const latestPrefs = readStoredConsent();
      if (
        !isCategoryAllowed("analytics", latestPrefs) ||
        typeof window.gtag !== "function"
      ) {
        return;
      }
      const marketingAllowed = isCategoryAllowed("marketing", latestPrefs);
      for (const id of state.gaTrackingIds) {
        window.gtag(
          "config",
          id,
          buildGaConfigParams(marketingAllowed, {page_path: pagePath})
        );
      }
    }, 0);
  }

  if (location.pathname !== previousLocation.pathname) {
    if (
      isCategoryAllowed("marketing", prefs) &&
      typeof window.fbq === "function"
    ) {
      window.fbq("dataProcessingOptions", ["LDU"], 0, 0);
      window.fbq("track", "PageView");
    }
    if (
      isCategoryAllowed("marketing", prefs) &&
      typeof window.lintrk === "function"
    ) {
      window.lintrk("track");
    }
  }
}
