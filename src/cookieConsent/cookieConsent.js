// Shared cookie consent storage contract between keploy.io and keploy.io/docs.
//
// Both sites are served on the same origin (https://keploy.io, with docs
// mounted at /docs/ behind CloudFront), so they share localStorage["cookieConsent"]
// and first-party privacy cookies (keploy_do_not_sell_share, keploy_sec_gpc).
// The JSON schema, key name, 365-day TTL, precedence rules, and custom window
// events match keploy/landing's lib/cookie-consent.ts so a choice made on either
// site is honoured immediately on the other without re-prompting.
//
// Precedence (matching keploy.io and app.keploy.io):
//   1. Necessary cookies are always allowed.
//   2. Global Privacy Control (GPC) and keploy_do_not_sell_share=1 always opt
//      out marketing and advertising signals (even over saved Accept All).
//   3. A saved banner or Cookie settings choice always persists and applies.
//   4. Otherwise, optional categories are enabled by default globally.

export const CONSENT_STORAGE_KEY = "cookieConsent";
export const DO_NOT_SELL_SHARE_COOKIE = "keploy_do_not_sell_share";
export const SEC_GPC_COOKIE = "keploy_sec_gpc";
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

function unquoteTrimmed(value) {
  const trimmed = value.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseBooleanFlagCookie(cookieHeader, cookieName) {
  if (typeof cookieHeader !== "string" || cookieHeader.trim() === "") {
    return false;
  }
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key !== cookieName) continue;
    const rawVal = part.slice(idx + 1).trim();
    let val = rawVal;
    try {
      val = decodeURIComponent(rawVal);
    } catch {
      val = rawVal;
    }
    if (unquoteTrimmed(val) === "1") return true;
  }
  return false;
}

/**
 * Parses `keploy_do_not_sell_share` from a cookie string. Scans all matching
 * cookies (handling duplicates, URI encoding, and quoted "1") and returns true
 * when any entry decodes to "1".
 */
export function parseDoNotSellOrShareCookie(cookieHeader) {
  return parseBooleanFlagCookie(cookieHeader, DO_NOT_SELL_SHARE_COOKIE);
}

/**
 * Parses the middleware-mirrored `keploy_sec_gpc` session cookie for browsers
 * or proxies that send HTTP `Sec-GPC: 1` without exposing
 * `navigator.globalPrivacyControl`.
 */
export function parseSecGpcCookie(cookieHeader) {
  return parseBooleanFlagCookie(cookieHeader, SEC_GPC_COOKIE);
}

/**
 * Returns true when the shared `keploy_do_not_sell_share=1` opt-out cookie is
 * active. Fails closed to true if reading document.cookie throws.
 */
export function isDoNotSellOrShareEnabled(cookieHeader) {
  if (cookieHeader !== undefined) {
    return parseDoNotSellOrShareCookie(cookieHeader);
  }
  if (typeof document === "undefined") return false;
  try {
    return parseDoNotSellOrShareCookie(document.cookie);
  } catch {
    return true;
  }
}

/**
 * Returns true when Global Privacy Control is active via either
 * `navigator.globalPrivacyControl === true` or the HTTP-mirrored
 * `keploy_sec_gpc=1` session cookie. Fails closed to true if reading
 * `globalPrivacyControl` or `document.cookie` throws.
 */
export function isGlobalPrivacyControlEnabled(nav, cookieHeader) {
  let jsGpc = false;
  if (nav !== undefined) {
    try {
      jsGpc = nav?.globalPrivacyControl === true;
    } catch {
      return true;
    }
  } else if (typeof navigator !== "undefined") {
    try {
      jsGpc = navigator.globalPrivacyControl === true;
    } catch {
      return true;
    }
  }
  if (jsGpc) return true;

  if (cookieHeader !== undefined) {
    return parseSecGpcCookie(cookieHeader);
  }
  if (typeof document === "undefined") return false;
  try {
    return parseSecGpcCookie(document.cookie);
  } catch {
    return true;
  }
}

/**
 * Parse a raw localStorage["cookieConsent"] value into structured v1
 * preferences. Returns null for missing values, malformed JSON, legacy
 * string values (e.g. "custom", "accepted"), wrong schema version, or
 * entries older than CONSENT_TTL_DAYS (re-showing the banner with clear
 * Opt out controls).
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

function normalizeConsentOptions(storedOrOptions) {
  if (
    isPlainObject(storedOrOptions) &&
    ("stored" in storedOrOptions ||
      "gpc" in storedOrOptions ||
      "doNotSell" in storedOrOptions)
  ) {
    return {
      hasStored: "stored" in storedOrOptions,
      stored: storedOrOptions.stored ?? null,
      gpc:
        "gpc" in storedOrOptions
          ? Boolean(storedOrOptions.gpc)
          : isGlobalPrivacyControlEnabled(),
      doNotSell:
        "doNotSell" in storedOrOptions
          ? Boolean(storedOrOptions.doNotSell)
          : isDoNotSellOrShareEnabled(),
    };
  }
  return {
    hasStored: storedOrOptions !== undefined,
    stored: storedOrOptions ?? null,
    gpc: isGlobalPrivacyControlEnabled(),
    doNotSell: isDoNotSellOrShareEnabled(),
  };
}

/**
 * Resolve whether a category is currently allowed on docs.
 * Exact precedence:
 * 1. "necessary" is always true.
 * 2. Unknown categories are always false.
 * 3. GPC and keploy_do_not_sell_share=1 always opt out "marketing".
 * 4. Stored banner/modal preferences always apply when present.
 * 5. Otherwise, optional categories default to true globally.
 */
export function isCategoryAllowed(category, storedOrOptions) {
  if (category === "necessary") return true;
  if (!OPTIONAL_CONSENT_CATEGORIES.includes(category)) return false;
  const opts = normalizeConsentOptions(storedOrOptions);
  if (category === "marketing" && (opts.gpc || opts.doNotSell)) {
    return false;
  }
  const prefs = opts.hasStored ? opts.stored : readStoredConsent();
  if (prefs !== null) {
    return Boolean(prefs[category]);
  }
  return true;
}

/**
 * Returns true only when advertising/conversion signals are permitted:
 * marketing is allowed AND neither GPC nor keploy_do_not_sell_share=1 is active.
 */
export function isAdsAllowed(storedOrOptions) {
  const opts = normalizeConsentOptions(storedOrOptions);
  if (opts.gpc || opts.doNotSell) return false;
  return isCategoryAllowed("marketing", storedOrOptions);
}

/**
 * Initial switch state when opening the Customize Consent Preferences modal.
 * Saved preferences apply when present; otherwise optional toggles reflect
 * global default-on (true), with marketing forced off under GPC or Do Not Sell.
 */
export function getDefaultModalChoices(
  stored,
  gpc = isGlobalPrivacyControlEnabled(),
  doNotSell = isDoNotSellOrShareEnabled()
) {
  const marketingOptOut = Boolean(gpc) || Boolean(doNotSell);
  const prefs = stored !== undefined ? stored : readStoredConsent();
  if (prefs) {
    return {
      analytics: prefs.analytics,
      marketing: marketingOptOut ? false : prefs.marketing,
      functional: prefs.functional,
    };
  }
  return {
    analytics: true,
    marketing: !marketingOptOut,
    functional: true,
  };
}

/**
 * True when any optional category that was previously allowed is now turned
 * off. Callers reload the page on revocation so already-loaded third-party
 * scripts are torn down immediately and never fire on subsequent interactions.
 */
export function hasRevokedAnyCategory(previous, next) {
  if (!previous) return false;
  return OPTIONAL_CONSENT_CATEGORIES.some(
    (category) => previous[category] === true && next[category] === false
  );
}

export function saveConsentPreferences(choices, storage, now = new Date()) {
  const prefs = {
    version: CONSENT_SCHEMA_VERSION,
    necessary: true,
    analytics: Boolean(choices.analytics),
    marketing: Boolean(choices.marketing),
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
