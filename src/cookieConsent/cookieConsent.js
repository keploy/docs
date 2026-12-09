// Shared cookie consent storage contract between keploy.io and keploy.io/docs.
//
// Both sites are served on the same origin (https://keploy.io, with docs
// mounted at /docs/ behind CloudFront), so they share localStorage["cookieConsent"].
// The JSON schema, key name, 365-day TTL, and custom window events mirror
// keploy/landing's lib/cookie-consent.ts so a choice made on either site is
// honoured immediately on the other without re-prompting.
//
// Because docs is a static S3 site with no geo middleware, docs always fails
// closed (opt-in): until valid v1 preferences exist in localStorage, every
// optional category (analytics, marketing, functional) is denied.

export const CONSENT_STORAGE_KEY = "cookieConsent";
export const CONSENT_CHANGE_EVENT = "keploy:cookie-consent-changed";
export const OPEN_COOKIE_PREFERENCES_EVENT = "keploy:open-cookie-preferences";
export const CONSENT_SCHEMA_VERSION = 1;
export const CONSENT_TTL_DAYS = 365;
export const CONSENT_TTL_MS = CONSENT_TTL_DAYS * 24 * 60 * 60 * 1000;

export const OPTIONAL_CONSENT_CATEGORIES = [
  "analytics",
  "marketing",
  "functional",
];

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Parse a raw localStorage["cookieConsent"] value into structured v1
 * preferences. Returns null for missing values, malformed JSON, legacy
 * string values (e.g. "custom", "accepted"), wrong schema version, or
 * entries older than CONSENT_TTL_DAYS (fail closed -> re-prompt).
 */
export function parseStoredConsent(raw, nowMs = Date.now()) {
  if (!raw || typeof raw !== "string") return null;
  try {
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;
    if (
      parsed.version !== CONSENT_SCHEMA_VERSION ||
      parsed.necessary !== true ||
      typeof parsed.analytics !== "boolean" ||
      typeof parsed.marketing !== "boolean" ||
      typeof parsed.functional !== "boolean" ||
      typeof parsed.updatedAt !== "string"
    ) {
      return null;
    }
    const updatedAtMs = Date.parse(parsed.updatedAt);
    if (!Number.isFinite(updatedAtMs) || nowMs - updatedAtMs > CONSENT_TTL_MS) {
      return null;
    }
    return {
      version: CONSENT_SCHEMA_VERSION,
      necessary: true,
      analytics: parsed.analytics,
      marketing: parsed.marketing,
      functional: parsed.functional,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return null;
  }
}

export function readStoredConsent(storage, nowMs = Date.now()) {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
        ? window.localStorage
        : null;
    if (!store) return null;
    return parseStoredConsent(store.getItem(CONSENT_STORAGE_KEY), nowMs);
  } catch {
    return null;
  }
}

/**
 * True when the browser sends the Global Privacy Control (GPC) signal
 * (`navigator.globalPrivacyControl === true`), which Keploy honours as an
 * opt-out of sale or sharing by blocking all marketing/advertising tags.
 */
export function isGlobalPrivacyControlEnabled(nav) {
  const target =
    nav !== undefined
      ? nav
      : typeof navigator !== "undefined"
      ? navigator
      : null;
  return Boolean(target && target.globalPrivacyControl === true);
}

/**
 * Resolve whether a category is currently allowed on docs.
 * "necessary" is always true; optional categories require explicit v1 consent.
 * When Global Privacy Control (GPC) is active, "marketing" is always denied
 * even if stored preferences previously allowed it.
 */
export function isCategoryAllowed(category, stored, nav) {
  if (category === "necessary") return true;
  if (!OPTIONAL_CONSENT_CATEGORIES.includes(category)) return false;
  if (category === "marketing" && isGlobalPrivacyControlEnabled(nav)) {
    return false;
  }
  const prefs = stored !== undefined ? stored : readStoredConsent();
  return Boolean(prefs && prefs[category] === true);
}

/**
 * Initial switch state when opening the Customize Consent Preferences modal.
 * Before a choice is stored on docs, optional toggles always start unchecked.
 * When GPC is active, marketing always starts unchecked.
 */
export function getDefaultModalChoices(stored, nav) {
  const gpcActive = isGlobalPrivacyControlEnabled(nav);
  const prefs = stored !== undefined ? stored : readStoredConsent();
  if (prefs) {
    return {
      analytics: prefs.analytics,
      marketing: gpcActive ? false : prefs.marketing,
      functional: prefs.functional,
    };
  }
  return {
    analytics: false,
    marketing: false,
    functional: false,
  };
}

/**
 * True when any optional category that was previously allowed is now turned
 * off. Callers reload the page on revocation so already-loaded third-party
 * scripts are torn down immediately and never fire on subsequent interactions.
 */
export function hasRevokedAnyCategory(previous, next, nav) {
  if (!previous) return false;
  return OPTIONAL_CONSENT_CATEGORIES.some(
    (category) =>
      isCategoryAllowed(category, previous, nav) &&
      !isCategoryAllowed(category, next, nav)
  );
}

export function saveConsentPreferences(
  choices,
  storage,
  now = new Date(),
  nav
) {
  const gpcActive = isGlobalPrivacyControlEnabled(nav);
  const prefs = {
    version: CONSENT_SCHEMA_VERSION,
    necessary: true,
    analytics: Boolean(choices.analytics),
    marketing: gpcActive ? false : Boolean(choices.marketing),
    functional: Boolean(choices.functional),
    updatedAt: now.toISOString(),
  };

  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
        ? window.localStorage
        : null;
    if (store) {
      store.setItem(CONSENT_STORAGE_KEY, JSON.stringify(prefs));
    }
  } catch {
    // Private browsing or blocked storage: continue notifying listeners.
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(CONSENT_CHANGE_EVENT, {detail: prefs})
    );
  }

  return prefs;
}

let revocationReloadTriggered = false;

/**
 * Trigger a single page reload after consent revocation so already-loaded
 * vendor scripts are torn down cleanly without double-reloading.
 */
export function triggerRevocationReload() {
  if (revocationReloadTriggered || typeof window === "undefined") return;
  revocationReloadTriggered = true;
  window.location.reload();
}

export function openCookiePreferences() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(OPEN_COOKIE_PREFERENCES_EVENT));
  }
}

export function subscribeConsentChange(listener) {
  if (typeof window === "undefined") {
    return () => {};
  }
  const onCustom = (event) => {
    listener(event?.detail ?? readStoredConsent(), "custom");
  };
  const onStorage = (event) => {
    if (event.key === null || event.key === CONSENT_STORAGE_KEY) {
      listener(readStoredConsent(), "storage");
    }
  };
  window.addEventListener(CONSENT_CHANGE_EVENT, onCustom);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CONSENT_CHANGE_EVENT, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}
