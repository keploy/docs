// Consent-gated loader for optional analytics, marketing, and functional
// scripts on keploy.io/docs.
//
// Categories:
//   - analytics:  Google Analytics (G-LLS95VWZPC + G-TLL6DW2H6N),
//                 Keploy Session Telemetry (telemetry.keploy.io/sessions/sdk.js),
//                 and Microsoft Clarity (/docs/scripts/clarity.js)
//   - marketing:  Meta Pixel (2006330080011702, keploy.io hostname only,
//                 always configured with LDU before init),
//                 LinkedIn Insight Tag (LINKEDIN_PARTNER_ID),
//                 Apollo (/docs/js/apollo-init.js), and Google Ads signals
//   - functional: Chatwoot support chat (/docs/scripts/chatwoot.js)
//
// Engagement tiers are preserved once a category is allowed:
//   - GA, Keploy Session Telemetry, Meta Pixel, and LinkedIn load as soon as
//     their category is allowed.
//   - Clarity and Apollo load after analytics/marketing permission + user
//     engagement (pointerdown, keydown, scroll, touchstart, or SPA navigation).
//   - Chatwoot loads after functional permission + direct engagement
//     (pointerdown, keydown, touchstart, or SPA navigation — never scroll alone).

import {
  configureCookieConsent,
  expireMarketingCookies,
  isAdsAllowed,
  isCategoryAllowed,
  marketingOptOutSignal,
  mirrorLocalRefusalIfNeeded,
  readStoredConsent,
  resolveConsentMode,
  stripAdClickIdsFromSearch,
  stripAdClickIdsFromUrl,
  subscribeConsentChange,
  subscribeConsentModeChange,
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
  gaConsentDefaulted: false,
  lastGaConsentKey: null,
  lastPageLocation: "",
  lastSafePageLocation: "",
  telemetryLoaded: false,
  clarityLoaded: false,
  metaPixelLoaded: false,
  linkedinLoaded: false,
  apolloLoaded: false,
  chatwootLoaded: false,
};

let unsubscribeConsent = null;
let unsubscribeMode = null;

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

export function buildGoogleConsentState(analyticsAllowed, adsAllowed) {
  const analyticsState = analyticsAllowed ? "granted" : "denied";
  const adState = adsAllowed ? "granted" : "denied";
  return {
    analytics_storage: analyticsState,
    ad_storage: adState,
    ad_user_data: adState,
    ad_personalization: adState,
  };
}

function resolveHrefFromLocation(loc) {
  if (!loc || typeof loc.pathname !== "string") return "";
  const origin =
    typeof window !== "undefined" &&
    typeof window.location?.origin === "string" &&
    window.location.origin !== "null"
      ? window.location.origin
      : typeof window !== "undefined" &&
        window.location?.protocol &&
        window.location?.hostname
      ? `${window.location.protocol}//${window.location.hostname}${
          window.location.port ? `:${window.location.port}` : ""
        }`
      : "";
  return origin
    ? `${origin}${loc.pathname}${loc.search || ""}${loc.hash || ""}`
    : "";
}

function syncGoogleAdsSignals(adsAllowed) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }
  window.gtag("set", "ads_data_redaction", true);
  window.gtag("set", "restricted_data_processing", true);
  window.gtag("set", "allow_google_signals", Boolean(adsAllowed));
  window.gtag("set", "allow_ad_personalization_signals", Boolean(adsAllowed));
}

function syncGoogleConsentUpdate(analyticsAllowed, adsAllowed) {
  if (
    !state.gaConsentDefaulted ||
    typeof window === "undefined" ||
    typeof window.gtag !== "function"
  ) {
    return;
  }
  const nextKey = `${analyticsAllowed ? 1 : 0}:${adsAllowed ? 1 : 0}`;
  if (nextKey === state.lastGaConsentKey) {
    return;
  }
  state.lastGaConsentKey = nextKey;
  window.gtag(
    "consent",
    "update",
    buildGoogleConsentState(analyticsAllowed, adsAllowed)
  );
  syncGoogleAdsSignals(adsAllowed);
}

function loadGoogleAnalytics(analyticsAllowed, adsAllowed) {
  if (state.gaLoaded || !isProductionBuild() || typeof window === "undefined") {
    return;
  }
  const ids = state.gaTrackingIds.filter(Boolean);
  if (ids.length === 0) return;

  state.gaLoaded = true;
  state.gaConsentDefaulted = true;
  state.lastGaConsentKey = `${analyticsAllowed ? 1 : 0}:${adsAllowed ? 1 : 0}`;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }
  // Emit Google Consent Mode v2 default strictly BEFORE js, config, and gtag/js.
  window.gtag(
    "consent",
    "default",
    buildGoogleConsentState(analyticsAllowed, adsAllowed)
  );
  syncGoogleAdsSignals(adsAllowed);
  const rawHref =
    typeof window.location?.href === "string" ? window.location.href : "";
  const safeLocation = rawHref ? stripAdClickIdsFromUrl(rawHref) : "";
  if (rawHref) {
    state.lastPageLocation = rawHref;
  }
  if (safeLocation) {
    state.lastSafePageLocation = safeLocation;
  }
  const redactionOverrides = {};
  if (!adsAllowed) {
    const rawRef =
      typeof document !== "undefined" && typeof document.referrer === "string"
        ? document.referrer
        : "";
    if (safeLocation) {
      redactionOverrides.page_location = safeLocation;
    }
    if (rawRef) {
      redactionOverrides.page_referrer = stripAdClickIdsFromUrl(rawRef);
    }
    if (Object.keys(redactionOverrides).length > 0) {
      // Apply page_location/page_referrer via gtag("set") rather than inside
      // gtag("config", id, ...) so per-target config never shadows subsequent
      // SPA navigation updates on secondary GA4 containers (e.g. G-TLL6DW2H6N).
      window.gtag("set", redactionOverrides);
    }
  }
  window.gtag("js", new Date());
  for (const id of ids) {
    window.gtag("config", id, {
      anonymize_ip: true,
      restricted_data_processing: true,
      allow_google_signals: Boolean(adsAllowed),
      allow_ad_personalization_signals: Boolean(adsAllowed),
    });
  }
  appendScriptOnce(
    "keploy-ga-gtag",
    `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids[0])}`
  );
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

function loadMetaPixel(prefs) {
  if (
    state.metaPixelLoaded ||
    !isProductionBuild() ||
    typeof window === "undefined"
  ) {
    return;
  }
  if (!isAdsAllowed(prefs)) {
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
  // Enable Meta Limited Data Use (LDU) BEFORE initializing the pixel.
  window.fbq("dataProcessingOptions", ["LDU"], 0, 0);
  window.fbq("init", META_PIXEL_ID);
  window.fbq("track", "PageView");
}

function loadLinkedInInsightTag(prefs) {
  if (
    state.linkedinLoaded ||
    !isProductionBuild() ||
    typeof window === "undefined"
  ) {
    return;
  }
  if (!isAdsAllowed(prefs)) {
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

function loadApollo(prefs) {
  if (state.apolloLoaded || typeof window === "undefined") return;
  if (!isAdsAllowed(prefs)) return;
  state.apolloLoaded = true;
  appendScriptOnce("keploy-apollo-loader", "/docs/js/apollo-init.js");
}

function loadChatwoot() {
  if (state.chatwootLoaded || typeof window === "undefined") return;
  state.chatwootLoaded = true;
  appendScriptOnce("keploy-chatwoot-loader", "/docs/scripts/chatwoot.js");
}

export function resetTrackerLoaderForTests() {
  if (unsubscribeConsent) {
    unsubscribeConsent();
    unsubscribeConsent = null;
  }
  if (unsubscribeMode) {
    unsubscribeMode();
    unsubscribeMode = null;
  }
  if (typeof window !== "undefined") {
    for (const eventName of SCROLL_ENGAGEMENT_EVENTS) {
      window.removeEventListener(eventName, onScrollEngagement);
    }
    for (const eventName of DIRECT_ENGAGEMENT_EVENTS) {
      window.removeEventListener(eventName, onDirectEngagement);
    }
  }
  state.initialized = false;
  state.gaTrackingIds = DEFAULT_GA_TRACKING_IDS;
  state.linkedinPartnerId = "";
  state.scrollEngaged = false;
  state.directEngaged = false;
  state.gaLoaded = false;
  state.gaConsentDefaulted = false;
  state.lastGaConsentKey = null;
  state.lastPageLocation = "";
  state.lastSafePageLocation = "";
  state.telemetryLoaded = false;
  state.clarityLoaded = false;
  state.metaPixelLoaded = false;
  state.linkedinLoaded = false;
  state.apolloLoaded = false;
  state.chatwootLoaded = false;
}

export function configureTrackers(customFields) {
  if (!customFields || typeof customFields !== "object") return;
  configureCookieConsent(customFields);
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
  if (typeof window === "undefined") return;
  const prefs = stored !== undefined ? stored : readStoredConsent();
  const optOutSignal = marketingOptOutSignal();
  const adsAllowed = isAdsAllowed(prefs);

  if (optOutSignal !== null || (prefs && prefs.marketing === false)) {
    expireMarketingCookies();
  }

  const analyticsAllowed = isCategoryAllowed("analytics", prefs);
  if (analyticsAllowed) {
    const wasGaLoaded = state.gaLoaded;
    loadGoogleAnalytics(analyticsAllowed, adsAllowed);
    if (wasGaLoaded) {
      syncGoogleConsentUpdate(analyticsAllowed, adsAllowed);
    }
    loadKeployTelemetry();
    if (state.scrollEngaged) {
      loadClarity();
    }
  } else if (state.gaLoaded) {
    syncGoogleConsentUpdate(false, adsAllowed);
  }

  if (adsAllowed) {
    loadMetaPixel(prefs);
    loadLinkedInInsightTag(prefs);
    if (state.scrollEngaged) {
      loadApollo(prefs);
    }
  }

  if (isCategoryAllowed("functional", prefs) && state.directEngaged) {
    loadChatwoot();
  }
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

  if (marketingOptOutSignal() !== null) {
    expireMarketingCookies();
  }

  for (const eventName of SCROLL_ENGAGEMENT_EVENTS) {
    window.addEventListener(eventName, onScrollEngagement, {passive: true});
  }
  for (const eventName of DIRECT_ENGAGEMENT_EVENTS) {
    window.addEventListener(eventName, onDirectEngagement, {passive: true});
  }

  unsubscribeConsent = subscribeConsentChange((nextPrefs, source) => {
    const hadAnalyticsRevoked =
      (state.gaLoaded || state.telemetryLoaded || state.clarityLoaded) &&
      !isCategoryAllowed("analytics", nextPrefs);
    const hadMarketingRevoked =
      (state.metaPixelLoaded || state.linkedinLoaded || state.apolloLoaded) &&
      !isAdsAllowed(nextPrefs);
    const hadFunctionalRevoked =
      state.chatwootLoaded && !isCategoryAllowed("functional", nextPrefs);

    if (hadAnalyticsRevoked || hadMarketingRevoked || hadFunctionalRevoked) {
      if (state.gaLoaded) {
        syncGoogleConsentUpdate(
          isCategoryAllowed("analytics", nextPrefs),
          isAdsAllowed(nextPrefs)
        );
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

  unsubscribeMode = subscribeConsentModeChange(() => {
    syncTrackersWithConsent();
  });

  // Single-shot mirror of any pre-existing localStorage refusal into the
  // cross-subdomain `keploy_consent_choice` cookie.
  void mirrorLocalRefusalIfNeeded();

  // Resolve region mode asynchronously when `keploy_consent_mode` is absent
  // under "EEA_UK_CH" (fails closed to "opt_in" until verified with nonce echo).
  void resolveConsentMode();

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
  const prevRawFallback = resolveHrefFromLocation(previousLocation);
  const previousRawLocation = state.lastPageLocation || prevRawFallback;
  const previousSafeLocation =
    state.lastSafePageLocation ||
    (prevRawFallback ? stripAdClickIdsFromUrl(prevRawFallback) : "");
  const prefs = readStoredConsent();
  const adsAllowed = isAdsAllowed(prefs);
  syncTrackersWithConsent(prefs);

  const rawHref =
    (typeof window.location?.href === "string" && window.location.href) ||
    resolveHrefFromLocation(location);
  const currentSafeLocation = rawHref ? stripAdClickIdsFromUrl(rawHref) : "";
  if (rawHref) {
    state.lastPageLocation = rawHref;
  }
  if (currentSafeLocation) {
    state.lastSafePageLocation = currentSafeLocation;
  }

  if (
    isCategoryAllowed("analytics", prefs) &&
    typeof window.gtag === "function"
  ) {
    const safeSearch = adsAllowed
      ? location.search || ""
      : stripAdClickIdsFromSearch(location.search || "");
    const pagePath = `${location.pathname}${safeSearch}${location.hash || ""}`;
    const routeOverrides = {};
    const nextPageLocation = adsAllowed ? rawHref : currentSafeLocation;
    const nextPageReferrer = adsAllowed
      ? previousRawLocation
      : previousSafeLocation;
    if (nextPageLocation) {
      routeOverrides.page_location = nextPageLocation;
    }
    if (nextPageReferrer) {
      routeOverrides.page_referrer = nextPageReferrer;
    }
    if (Object.keys(routeOverrides).length > 0) {
      window.gtag("set", routeOverrides);
    }
    for (const id of state.gaTrackingIds) {
      window.gtag("config", id, {
        page_path: pagePath,
        anonymize_ip: true,
        restricted_data_processing: true,
        allow_google_signals: adsAllowed,
        allow_ad_personalization_signals: adsAllowed,
      });
    }
  }

  if (location.pathname !== previousLocation.pathname) {
    if (adsAllowed && typeof window.fbq === "function") {
      window.fbq("track", "PageView");
    }
    if (adsAllowed && typeof window.lintrk === "function") {
      window.lintrk("track");
    }
  }
}
