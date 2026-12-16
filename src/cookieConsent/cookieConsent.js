// Shared cookie consent storage and cross-subdomain sync contract for
// keploy.io/docs.
//
// keploy.io and keploy.io/docs share the same origin (https://keploy.io), so
// they share localStorage["cookieConsent"] and localStorage["cookie_notice_dismissed_v1"].
// Cross-subdomain consent state (.keploy.io, shared with app.keploy.io) lives
// in the tri-state cookie `keploy_consent_choice` (`v1:a[01-]m[01-]f[01-]`) and
// the CPRA marketing alias `keploy_do_not_sell_share=1`.
//
// Region mode fails closed to "EEA_UK_CH" unless explicitly built with
// NEXT_PUBLIC_COOKIE_OPT_IN_REGIONS="NONE". Under "EEA_UK_CH", docs reads the
// `keploy_consent_mode` cookie (fail-closed opt_in-wins across duplicates) and,
// when absent, queries same-origin `GET /consent-mode?n=<nonce>` requiring an
// exact nonce echo (failing closed to "opt_in" on any error or mismatch).

export const CONSENT_STORAGE_KEY = "cookieConsent";
export const NOTICE_DISMISSED_STORAGE_KEY = "cookie_notice_dismissed_v1";
export const CONSENT_FORWARD_PENDING_STORAGE_KEY =
  "keploy_consent_forward_pending_v1";
export const CONSENT_CHANGE_EVENT = "keploy:cookie-consent-changed";
export const CONSENT_MODE_CHANGE_EVENT = "keploy:cookie-consent-mode-changed";
export const OPEN_COOKIE_PREFERENCES_EVENT = "keploy:open-cookie-preferences";
export const CONSENT_SCHEMA_VERSION = 1;
export const CONSENT_TTL_DAYS = 365;
export const CONSENT_TTL_MS = CONSENT_TTL_DAYS * 24 * 60 * 60 * 1000;
export const COOKIE_MAX_AGE_SECONDS = CONSENT_TTL_DAYS * 24 * 60 * 60;

export const OPT_IN_REGIONS_EEA_UK_CH = "EEA_UK_CH";
export const OPT_IN_REGIONS_NONE = "NONE";
export const CONSENT_MODE_OPT_IN = "opt_in";
export const CONSENT_MODE_OPT_OUT = "opt_out";

export const CONSENT_CHOICE_COOKIE_NAME = "keploy_consent_choice";
export const CONSENT_MODE_COOKIE_NAME = "keploy_consent_mode";
export const DO_NOT_SELL_SHARE_COOKIE_NAME = "keploy_do_not_sell_share";
export const SEC_GPC_COOKIE_NAME = "keploy_sec_gpc";
export const DNT_COOKIE_NAME = "keploy_dnt";

export const CONSENT_CHOICE_ENDPOINT = "/consent-choice";
export const CONSENT_MODE_ENDPOINT = "/consent-mode";

export const CONSENT_CHOICE_COOKIE_RE = /^v1:a([01-])m([01-])f([01-])$/;
export const CONSENT_MODE_NONCE_RE = /^[A-Za-z0-9_-]{16,64}$/;

export const OPTIONAL_CONSENT_CATEGORIES = [
  "analytics",
  "marketing",
  "functional",
];

/** Ad click identifier query/event parameters stripped whenever ads are disallowed. */
export const AD_CLICK_ID_KEYS = new Set([
  "gclid",
  "fbclid",
  "gbraid",
  "wbraid",
  "msclkid",
]);

export function stripAdClickIdsFromSearch(search) {
  if (!search || typeof search !== "string") return "";
  const raw = search.startsWith("?") ? search.slice(1) : search;
  if (!raw) return "";
  const params = new URLSearchParams(raw);
  for (const key of Array.from(params.keys())) {
    if (AD_CLICK_ID_KEYS.has(key.toLowerCase())) {
      params.delete(key);
    }
  }
  const next = params.toString();
  return next ? `?${next}` : "";
}

export function stripAdClickIdsFromUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    let removed = false;
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (AD_CLICK_ID_KEYS.has(key.toLowerCase())) {
        parsed.searchParams.delete(key);
        removed = true;
      }
    }
    return removed ? parsed.toString() : rawUrl;
  } catch {
    return rawUrl;
  }
}

export function stripAdClickIdParams(params) {
  const cleaned = {};
  for (const [key, value] of Object.entries(params || {})) {
    if (AD_CLICK_ID_KEYS.has(key.toLowerCase())) continue;
    cleaned[key] = value;
  }
  return cleaned;
}

const KEPLOY_DOMAIN_RE = /^(?:[a-z0-9-]+\.)*keploy\.io$/i;
const FIXED_MARKETING_COOKIES = [
  "_fbp",
  "_fbc",
  "_gcl_aw",
  "_gcl_dc",
  "_gcl_gb",
  "_gcl_au",
];
const NONCE_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
const REQUEST_TIMEOUT_MS = 2000;

let configuredCookieOptInRegions = OPT_IN_REGIONS_EEA_UK_CH;
let resolvedRemoteConsentMode = null;
let consentModeResolvePromise = null;
let mirrorAttempted = false;
let revocationReloadTriggered = false;

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOwn(obj, key) {
  return Boolean(obj) && Object.prototype.hasOwnProperty.call(obj, key);
}

/**
 * Normalize NEXT_PUBLIC_COOKIE_OPT_IN_REGIONS fail-closed.
 * Only the exact token "NONE" enables global default-on opt-out mode.
 * Unset, empty string, or any other value fails closed to "EEA_UK_CH".
 */
export function normalizeCookieOptInRegions(value) {
  return value === OPT_IN_REGIONS_NONE
    ? OPT_IN_REGIONS_NONE
    : OPT_IN_REGIONS_EEA_UK_CH;
}

export function configureCookieConsent(customFields) {
  if (!customFields || typeof customFields !== "object") return;
  if (hasOwn(customFields, "cookieOptInRegions")) {
    const next = normalizeCookieOptInRegions(customFields.cookieOptInRegions);
    if (next !== configuredCookieOptInRegions) {
      configuredCookieOptInRegions = next;
      resolvedRemoteConsentMode = null;
      consentModeResolvePromise = null;
    }
  }
}

export function getConfiguredCookieOptInRegions() {
  return configuredCookieOptInRegions;
}

export function resetCookieConsentRuntimeForTests() {
  configuredCookieOptInRegions = OPT_IN_REGIONS_EEA_UK_CH;
  resolvedRemoteConsentMode = null;
  consentModeResolvePromise = null;
  mirrorAttempted = false;
  revocationReloadTriggered = false;
}

function readCookieStringStrict(env) {
  if (hasOwn(env, "cookieString")) {
    return typeof env.cookieString === "string" ? env.cookieString : "";
  }
  const doc = hasOwn(env, "document")
    ? env.document
    : typeof document !== "undefined"
    ? document
    : null;
  if (!doc) return "";
  const raw = doc.cookie;
  return typeof raw === "string" ? raw : "";
}

function safeReadCookieString(env) {
  try {
    return readCookieStringStrict(env);
  } catch {
    return "";
  }
}

/**
 * Return ALL values for a given cookie name in a Cookie header / document.cookie
 * string so duplicate cookies (e.g. host-only + .keploy.io) are all inspected.
 */
export function getAllCookieValues(name, cookieString) {
  if (!cookieString || typeof cookieString !== "string") return [];
  const results = [];
  const parts = cookieString.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    if (key !== name) continue;
    const rawVal = trimmed.slice(eqIdx + 1).trim();
    try {
      results.push(decodeURIComponent(rawVal));
    } catch {
      results.push(rawVal);
    }
  }
  return results;
}

/**
 * Parse all `keploy_consent_mode` cookies with fail-closed opt_in-wins merging.
 * Returns "opt_in", "opt_out", or null if the cookie is absent.
 */
export function parseConsentModeCookie(cookieString) {
  const str =
    cookieString !== undefined ? cookieString : safeReadCookieString();
  const values = getAllCookieValues(CONSENT_MODE_COOKIE_NAME, str);
  if (values.length === 0) return null;
  let sawOptOut = false;
  for (const value of values) {
    if (value === CONSENT_MODE_OPT_OUT) {
      sawOptOut = true;
    } else {
      // Any "opt_in" or malformed value wins fail-closed.
      return CONSENT_MODE_OPT_IN;
    }
  }
  return sawOptOut ? CONSENT_MODE_OPT_OUT : CONSENT_MODE_OPT_IN;
}

function mergeConsentBit(current, bitChar) {
  if (bitChar === "0") return false;
  if (bitChar === "1") return current === false ? false : true;
  return current;
}

/**
 * Parse and merge ALL duplicate `keploy_consent_choice` cookies (and
 * `keploy_do_not_sell_share=1`) using refusal-wins precedence (`0` > `1` > `-`).
 */
export function parseConsentChoiceCookie(cookieString) {
  const str =
    cookieString !== undefined ? cookieString : safeReadCookieString();
  const merged = {
    analytics: null,
    marketing: null,
    functional: null,
    hasCookie: false,
  };

  const choiceValues = getAllCookieValues(CONSENT_CHOICE_COOKIE_NAME, str);
  for (const value of choiceValues) {
    const match = CONSENT_CHOICE_COOKIE_RE.exec(value);
    if (!match) continue;
    merged.hasCookie = true;
    merged.analytics = mergeConsentBit(merged.analytics, match[1]);
    merged.marketing = mergeConsentBit(merged.marketing, match[2]);
    merged.functional = mergeConsentBit(merged.functional, match[3]);
  }

  const dnssValues = getAllCookieValues(DO_NOT_SELL_SHARE_COOKIE_NAME, str);
  if (dnssValues.some((v) => v === "1")) {
    merged.hasCookie = true;
    merged.marketing = false;
  }

  return merged;
}

export function formatConsentChoiceCookie(bits) {
  const encodeBit = (v) => (v === false ? "0" : v === true ? "1" : "-");
  return `v1:a${encodeBit(bits?.analytics)}m${encodeBit(
    bits?.marketing
  )}f${encodeBit(bits?.functional)}`;
}

/**
 * Merge an incoming consent update onto existing merged cookie bits:
 *   - false -> sets bit to false ("0")
 *   - true  -> sets bit to true ("1") (explicit live grant)
 *   - null / undefined -> preserves existing bit (never resets a0/m0/f0 to "-")
 */
export function mergeConsentChoiceBits(existing, update) {
  const result = {
    analytics: existing?.analytics ?? null,
    marketing: existing?.marketing ?? null,
    functional: existing?.functional ?? null,
  };
  if (!update || typeof update !== "object") return result;
  for (const cat of OPTIONAL_CONSENT_CATEGORIES) {
    if (update[cat] === false) {
      result[cat] = false;
    } else if (update[cat] === true) {
      result[cat] = true;
    }
  }
  return result;
}

/**
 * True when Global Privacy Control (GPC) is enabled via JS API or mirrored
 * `keploy_sec_gpc=1` cookie. Fails closed (returns true) if getters throw.
 */
export function isGlobalPrivacyControlEnabled(env) {
  try {
    const nav = hasOwn(env, "navigator")
      ? env.navigator
      : typeof navigator !== "undefined"
      ? navigator
      : null;
    if (
      nav &&
      (nav.globalPrivacyControl === true || nav.globalPrivacyControl === "1")
    ) {
      return true;
    }
    const cookieStr = readCookieStringStrict(env);
    return getAllCookieValues(SEC_GPC_COOKIE_NAME, cookieStr).some(
      (v) => v === "1"
    );
  } catch {
    return true;
  }
}

/**
 * True when Do Not Track (DNT) is enabled via standard/legacy JS properties
 * or mirrored `keploy_dnt=1` cookie. Fails closed (returns true) if getters throw.
 */
export function isDoNotTrackEnabled(env) {
  try {
    const nav = hasOwn(env, "navigator")
      ? env.navigator
      : typeof navigator !== "undefined"
      ? navigator
      : null;
    const win = hasOwn(env, "window")
      ? env.window
      : typeof window !== "undefined"
      ? window
      : null;
    if (
      nav &&
      (nav.doNotTrack === "1" ||
        nav.doNotTrack === "yes" ||
        nav.msDoNotTrack === "1")
    ) {
      return true;
    }
    if (win && win.doNotTrack === "1") {
      return true;
    }
    const cookieStr = readCookieStringStrict(env);
    return getAllCookieValues(DNT_COOKIE_NAME, cookieStr).some(
      (v) => v === "1"
    );
  } catch {
    return true;
  }
}

/**
 * True when Do Not Sell or Share is enabled via `keploy_do_not_sell_share=1`
 * or any `keploy_consent_choice` duplicate carrying `m0`. Fails closed on error.
 */
export function isDoNotSellOrShareEnabled(env) {
  try {
    const cookieStr = readCookieStringStrict(env);
    if (
      getAllCookieValues(DO_NOT_SELL_SHARE_COOKIE_NAME, cookieStr).some(
        (v) => v === "1"
      )
    ) {
      return true;
    }
    const choice = parseConsentChoiceCookie(cookieStr);
    return choice.marketing === false;
  } catch {
    return true;
  }
}

/**
 * Single canonical marketing opt-out signal helper (`gpc` > `dnt` > `dnss` > null).
 * Fails closed on throwing browser/cookie getters.
 */
export function marketingOptOutSignal(env) {
  if (isGlobalPrivacyControlEnabled(env)) return "gpc";
  if (isDoNotTrackEnabled(env)) return "dnt";
  if (isDoNotSellOrShareEnabled(env)) return "dnss";
  return null;
}

export function generateConsentNonce(env) {
  const cryptoObj = hasOwn(env, "crypto")
    ? env.crypto
    : typeof globalThis !== "undefined"
    ? globalThis.crypto
    : null;
  const length = 24;
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    const bytes = new Uint8Array(length);
    cryptoObj.getRandomValues(bytes);
    let out = "";
    for (let i = 0; i < length; i += 1) {
      out += NONCE_ALPHABET[bytes[i] % NONCE_ALPHABET.length];
    }
    return out;
  }
  let fallback = "";
  for (let i = 0; i < length; i += 1) {
    fallback +=
      NONCE_ALPHABET[Math.floor(Math.random() * NONCE_ALPHABET.length)];
  }
  return fallback;
}

/**
 * Synchronous region consent mode resolution.
 *   - "NONE" -> "opt_out" immediately.
 *   - "EEA_UK_CH" -> `keploy_consent_mode` cookie (opt_in wins duplicates),
 *     else cached remote `/consent-mode` result, else fail-closed "opt_in".
 */
export function getConsentModeSync(env) {
  const regions = normalizeCookieOptInRegions(
    hasOwn(env, "cookieOptInRegions")
      ? env.cookieOptInRegions
      : configuredCookieOptInRegions
  );
  if (regions === OPT_IN_REGIONS_NONE) {
    return CONSENT_MODE_OPT_OUT;
  }
  const cookieMode = parseConsentModeCookie(safeReadCookieString(env));
  if (cookieMode !== null) {
    return cookieMode;
  }
  if (hasOwn(env, "resolvedRemoteMode")) {
    return env.resolvedRemoteMode === CONSENT_MODE_OPT_OUT
      ? CONSENT_MODE_OPT_OUT
      : CONSENT_MODE_OPT_IN;
  }
  if (!env && resolvedRemoteConsentMode !== null) {
    return resolvedRemoteConsentMode;
  }
  return CONSENT_MODE_OPT_IN;
}

/**
 * Resolve region consent mode asynchronously. Under "EEA_UK_CH" when no
 * `keploy_consent_mode` cookie is present, queries same-origin
 * `GET /consent-mode?n=<nonce>` and requires JSON `{ mode, nonce }` echoing
 * the exact nonce. Fails closed to "opt_in" on any error, bad status, or
 * nonce mismatch.
 */
export async function resolveConsentMode(env) {
  const regions = normalizeCookieOptInRegions(
    hasOwn(env, "cookieOptInRegions")
      ? env.cookieOptInRegions
      : configuredCookieOptInRegions
  );
  if (regions === OPT_IN_REGIONS_NONE) {
    if (!env) {
      resolvedRemoteConsentMode = CONSENT_MODE_OPT_OUT;
    }
    return CONSENT_MODE_OPT_OUT;
  }

  const cookieMode = parseConsentModeCookie(safeReadCookieString(env));
  if (cookieMode !== null) {
    if (!env) {
      resolvedRemoteConsentMode = cookieMode;
    }
    return cookieMode;
  }

  if (!env && resolvedRemoteConsentMode !== null) {
    return resolvedRemoteConsentMode;
  }
  if (!env && consentModeResolvePromise) {
    return consentModeResolvePromise;
  }

  const run = async () => {
    const fetchFn = hasOwn(env, "fetch")
      ? env.fetch
      : typeof fetch === "function"
      ? fetch
      : null;
    if (!fetchFn) {
      return CONSENT_MODE_OPT_IN;
    }

    const nonce = generateConsentNonce(env);
    if (!CONSENT_MODE_NONCE_RE.test(nonce)) {
      return CONSENT_MODE_OPT_IN;
    }

    const controller =
      typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller
      ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
      : null;

    let mode = CONSENT_MODE_OPT_IN;
    try {
      const res = await fetchFn(
        `${CONSENT_MODE_ENDPOINT}?n=${encodeURIComponent(nonce)}`,
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          headers: {Accept: "application/json"},
          ...(controller ? {signal: controller.signal} : {}),
        }
      );
      if (res && res.ok) {
        const data = await res.json();
        if (
          isPlainObject(data) &&
          data.nonce === nonce &&
          (data.mode === CONSENT_MODE_OPT_IN ||
            data.mode === CONSENT_MODE_OPT_OUT)
        ) {
          mode = data.mode;
        }
      }
    } catch {
      mode = CONSENT_MODE_OPT_IN;
    } finally {
      if (timer) clearTimeout(timer);
    }

    if (!env) {
      resolvedRemoteConsentMode = mode;
      consentModeResolvePromise = null;
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(CONSENT_MODE_CHANGE_EVENT, {detail: {mode}})
        );
      }
    }
    return mode;
  };

  if (!env) {
    consentModeResolvePromise = run();
    return consentModeResolvePromise;
  }
  return run();
}

export function subscribeConsentModeChange(listener) {
  if (typeof window === "undefined") {
    return () => {};
  }
  const onModeChange = (event) => {
    listener(event?.detail?.mode ?? getConsentModeSync());
  };
  window.addEventListener(CONSENT_MODE_CHANGE_EVENT, onModeChange);
  return () => {
    window.removeEventListener(CONSENT_MODE_CHANGE_EVENT, onModeChange);
  };
}

/**
 * Parse a raw localStorage["cookieConsent"] value into structured v1
 * preferences.
 *   - Legacy `"custom"` fails closed (all optional categories false,
 *     `legacyFailClosed: true`) so it NEVER falls through to default-on.
 *   - Records containing any refusal (`analytics === false ||
 *     marketing === false || functional === false`) NEVER TTL-expire.
 *   - All-true records still expire after CONSENT_TTL_DAYS.
 */
export function parseStoredConsent(raw, nowMs = Date.now()) {
  if (!raw || typeof raw !== "string") return null;
  if (raw.trim() === "custom") {
    return {
      version: CONSENT_SCHEMA_VERSION,
      necessary: true,
      analytics: false,
      marketing: false,
      functional: false,
      updatedAt: "",
      legacyFailClosed: true,
    };
  }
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
    if (!Number.isFinite(updatedAtMs)) {
      return null;
    }
    const hasRefusal =
      parsed.analytics === false ||
      parsed.marketing === false ||
      parsed.functional === false;
    if (!hasRefusal && nowMs - updatedAtMs > CONSENT_TTL_MS) {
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

export function isNoticeDismissed(storage) {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
        ? window.localStorage
        : null;
    if (!store) return false;
    return store.getItem(NOTICE_DISMISSED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Dismiss the opt-out notice banner (`OK`). Writes ONLY the separate dismissal
 * key and NEVER writes `cookieConsent` or `keploy_consent_choice`.
 */
export function dismissCookieNotice(storage) {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
        ? window.localStorage
        : null;
    if (store) {
      store.setItem(NOTICE_DISMISSED_STORAGE_KEY, "1");
    }
  } catch {
    // Ignore storage errors in private mode.
  }
}

export function isConsentForwardPending(storage) {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
        ? window.localStorage
        : null;
    if (!store) return false;
    return store.getItem(CONSENT_FORWARD_PENDING_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setConsentForwardPending(storage) {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
        ? window.localStorage
        : null;
    if (store) {
      store.setItem(CONSENT_FORWARD_PENDING_STORAGE_KEY, "1");
    }
  } catch {
    // Ignore storage errors in private mode.
  }
}

export function clearConsentForwardPending(storage) {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
        ? window.localStorage
        : null;
    if (!store) return;
    if (typeof store.removeItem === "function") {
      store.removeItem(CONSENT_FORWARD_PENDING_STORAGE_KEY);
    } else {
      store.setItem(CONSENT_FORWARD_PENDING_STORAGE_KEY, "");
    }
  } catch {
    // Ignore storage errors in private mode.
  }
}

/**
 * Resolve whether a category is currently allowed on docs.
 * Precedence:
 *   1. "necessary" -> always true.
 *   2. For "marketing": marketingOptOutSignal() !== null (GPC/DNT/DNSS/m0) -> false.
 *   3. Merged `keploy_consent_choice` refusal (`0`) -> false (beats older local true).
 *   4. Legacy `"custom"` fail-closed -> false.
 *   5. Stored local `cookieConsent` refusal (`false`) -> false.
 *   6. Cross-subdomain explicit grant (`1`) or local stored grant (`true`) -> true.
 *   7. Unset -> true in "opt_out" mode, false in "opt_in" mode.
 */
export function isCategoryAllowed(category, stored, env) {
  if (category === "necessary") return true;
  if (!OPTIONAL_CONSENT_CATEGORIES.includes(category)) return false;

  if (category === "marketing" && marketingOptOutSignal(env) !== null) {
    return false;
  }

  const cookieChoice = parseConsentChoiceCookie(safeReadCookieString(env));
  if (cookieChoice[category] === false) {
    return false;
  }

  const prefs = stored !== undefined ? stored : readStoredConsent(env?.storage);
  if (prefs && prefs.legacyFailClosed === true) {
    return false;
  }
  if (prefs && prefs[category] === false) {
    return false;
  }

  if (cookieChoice[category] === true) {
    return true;
  }
  if (prefs && prefs[category] === true) {
    return true;
  }

  return getConsentModeSync(env) === CONSENT_MODE_OPT_OUT;
}

/**
 * Canonical advertising/marketing gate used by Meta Pixel, LinkedIn Insight,
 * Apollo, and Google Ads signals. Routes through marketingOptOutSignal() and
 * honours merged keploy_consent_choice + local cookieConsent + region mode.
 */
export function isAdsAllowed(stored, env) {
  return (
    marketingOptOutSignal(env) === null &&
    isCategoryAllowed("marketing", stored, env)
  );
}

export function getEffectiveConsent(stored, env) {
  const prefs = stored !== undefined ? stored : readStoredConsent(env?.storage);
  return {
    analytics: isCategoryAllowed("analytics", prefs, env),
    marketing: isAdsAllowed(prefs, env),
    functional: isCategoryAllowed("functional", prefs, env),
  };
}

/**
 * Initial switch state when opening the Customize Consent Preferences modal.
 * Reflects effective consent (defaults ON in opt_out mode, OFF in opt_in mode,
 * OFF for marketing when GPC/DNT/DNSS is active, OFF on legacy "custom").
 */
export function getDefaultModalChoices(stored, env) {
  return getEffectiveConsent(stored, env);
}

/**
 * Determine whether the cookie banner should be displayed for the current mode.
 */
export function shouldShowCookieBanner(stored, env) {
  const prefs = stored !== undefined ? stored : readStoredConsent(env?.storage);
  if (prefs && prefs.legacyFailClosed === true) {
    return true;
  }
  const cookieChoice = parseConsentChoiceCookie(safeReadCookieString(env));
  const mode = getConsentModeSync(env);

  if (mode === CONSENT_MODE_OPT_OUT) {
    if (prefs) return false;
    if (isNoticeDismissed(env?.storage)) return false;
    if (cookieChoice.hasCookie) return false;
    return true;
  }

  if (prefs) return false;
  if (
    cookieChoice.analytics !== null &&
    cookieChoice.marketing !== null &&
    cookieChoice.functional !== null
  ) {
    return false;
  }
  return true;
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

function getLocationInfo(env) {
  const loc = hasOwn(env, "location")
    ? env.location
    : typeof window !== "undefined"
    ? window.location
    : null;
  return {
    hostname: loc?.hostname || "",
    isHttps: loc?.protocol === "https:",
  };
}

function getWritableDocument(env) {
  return hasOwn(env, "document")
    ? env.document
    : typeof document !== "undefined"
    ? document
    : null;
}

function isKeployHostname(hostname) {
  return typeof hostname === "string" && KEPLOY_DOMAIN_RE.test(hostname);
}

function writeCookieRaw(cookieLine, env) {
  try {
    const doc = getWritableDocument(env);
    if (doc) {
      doc.cookie = cookieLine;
    }
  } catch {
    // Ignore blocked cookie writes.
  }
}

function expireCookieEverywhere(name, env) {
  const {hostname, isHttps} = getLocationInfo(env);
  const secure = isHttps ? "; Secure" : "";
  writeCookieRaw(`${name}=; Path=/; Max-Age=0; SameSite=Lax${secure}`, env);
  if (isKeployHostname(hostname)) {
    writeCookieRaw(
      `${name}=; Domain=.keploy.io; Path=/; Max-Age=0; SameSite=Lax${secure}`,
      env
    );
  }
}

function listCookieNames(cookieString) {
  if (!cookieString || typeof cookieString !== "string") return [];
  const names = [];
  for (const part of cookieString.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    names.push(trimmed.slice(0, eqIdx).trim());
  }
  return names;
}

/**
 * Actively expire advertising/marketing cookies (`_fbp`, `_fbc`, `_gcl_*`) on
 * both host-only and `.keploy.io`. Leaves `_ga`/`_ga_*` untouched.
 */
export function expireMarketingCookies(env) {
  const dynamic = listCookieNames(safeReadCookieString(env)).filter((name) =>
    name.startsWith("_gcl_")
  );
  const targets = Array.from(new Set([...FIXED_MARKETING_COOKIES, ...dynamic]));
  for (const name of targets) {
    expireCookieEverywhere(name, env);
  }
}

/**
 * Actively expire Google Analytics cookies (`_ga`, `_ga_*`) on both host-only
 * and `.keploy.io`.
 */
export function expireAnalyticsCookies(env) {
  const dynamic = listCookieNames(safeReadCookieString(env)).filter((name) =>
    name.startsWith("_ga_")
  );
  const targets = Array.from(new Set(["_ga", ...dynamic]));
  for (const name of targets) {
    expireCookieEverywhere(name, env);
  }
}

/**
 * Unconditionally expire host-only variants (NO `Domain` attribute) of
 * `keploy_consent_choice` and `keploy_do_not_sell_share`. Must always be called
 * AFTER scanning duplicates so stale host-only cookies cannot shadow `.keploy.io`.
 */
export function clearHostOnlyConsentCookies(env) {
  const {isHttps} = getLocationInfo(env);
  const secure = isHttps ? "; Secure" : "";
  writeCookieRaw(
    `${CONSENT_CHOICE_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secure}`,
    env
  );
  writeCookieRaw(
    `${DO_NOT_SELL_SHARE_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secure}`,
    env
  );
}

function writeConsentCookiesFallback(merged, requestPayload, env) {
  const {hostname, isHttps} = getLocationInfo(env);
  const secure = isHttps ? "; Secure" : "";
  const domainAttr = isKeployHostname(hostname) ? "; Domain=.keploy.io" : "";
  const formatted = formatConsentChoiceCookie(merged);

  writeCookieRaw(
    `${CONSENT_CHOICE_COOKIE_NAME}=${formatted}${domainAttr}; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax${secure}`,
    env
  );

  if (merged.marketing === false) {
    writeCookieRaw(
      `${DO_NOT_SELL_SHARE_COOKIE_NAME}=1${domainAttr}; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax${secure}`,
      env
    );
  } else if (
    requestPayload.marketing === true &&
    !isGlobalPrivacyControlEnabled(env) &&
    !isDoNotTrackEnabled(env)
  ) {
    expireCookieEverywhere(DO_NOT_SELL_SHARE_COOKIE_NAME, env);
  }
}

/**
 * Sync consent choices to same-origin `POST /consent-choice`, with:
 *   1. Full duplicate cookie scan BEFORE clearing host-only variants.
 *   2. Forwarding of any pre-existing `0` refusal bits for omitted categories
 *      (never fabricating `true`).
 *   3. Unconditional client-side host-only clears (NO `Domain`).
 *   4. JS `.keploy.io` cookie fallback when `POST /consent-choice` is unavailable.
 */
export async function syncConsentChoiceCookie(payload, env) {
  const existing = parseConsentChoiceCookie(safeReadCookieString(env));

  const requestPayload = {};
  for (const cat of OPTIONAL_CONSENT_CATEGORIES) {
    if (payload && typeof payload[cat] === "boolean") {
      requestPayload[cat] = payload[cat];
    } else if (existing[cat] === false) {
      requestPayload[cat] = false;
    }
  }

  const merged = mergeConsentChoiceBits(existing, requestPayload);
  const formatted = formatConsentChoiceCookie(merged);
  const hasRefusalInRequest = Object.values(requestPayload).some(
    (value) => value === false
  );

  clearHostOnlyConsentCookies(env);

  let resOk = false;
  let parsedJsonOk = false;
  let forwardStatus = undefined;
  const fetchFn = hasOwn(env, "fetch")
    ? env.fetch
    : typeof fetch === "function"
    ? fetch
    : null;

  if (fetchFn) {
    const controller =
      typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller
      ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
      : null;
    try {
      const res = await fetchFn(CONSENT_CHOICE_ENDPOINT, {
        method: "POST",
        credentials: "same-origin",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(requestPayload),
        ...(controller ? {signal: controller.signal} : {}),
      });
      if (res && res.ok) {
        resOk = true;
        try {
          if (typeof res.json === "function") {
            const body = await res.json();
            if (isPlainObject(body)) {
              parsedJsonOk = true;
              if (hasOwn(body, "forward")) {
                forwardStatus = body.forward;
              }
            }
          }
        } catch {
          parsedJsonOk = false;
        }
      }
    } catch {
      resOk = false;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  let syncedByServer = false;
  let forwardPending = false;
  if (hasRefusalInRequest) {
    // Fail-closed, one path: for refusal POSTs, ONLY HTTP 200 valid JSON with
    // `forward === "ok"` or `forward === "none"` counts as confirmed. Any
    // non-2xx, network error, non-JSON 200, missing/invalid `forward`, or
    // `forward === "failed"` keeps `keploy_consent_forward_pending_v1 = "1"`
    // AND writes the `.keploy.io` JS fallback cookie.
    const refusalConfirmed =
      resOk &&
      parsedJsonOk &&
      (forwardStatus === "ok" || forwardStatus === "none");
    if (refusalConfirmed) {
      syncedByServer = true;
      clearConsentForwardPending(env?.storage);
      forwardPending = false;
    } else {
      syncedByServer = false;
      writeConsentCookiesFallback(merged, requestPayload, env);
      setConsentForwardPending(env?.storage);
      forwardPending = true;
    }
  } else {
    syncedByServer = resOk && parsedJsonOk;
    if (!syncedByServer) {
      writeConsentCookiesFallback(merged, requestPayload, env);
    }
    const hasAnyRemainingRefusal = OPTIONAL_CONSENT_CATEGORIES.some(
      (cat) => merged[cat] === false
    );
    if (!hasAnyRemainingRefusal) {
      clearConsentForwardPending(env?.storage);
    }
  }

  return {
    syncedByServer,
    forwardStatus,
    forwardPending,
    requestPayload,
    merged,
    formatted,
  };
}

function writeStoredConsentToStorage(prefs, storage) {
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

  writeStoredConsentToStorage(prefs, storage);

  if (prefs.marketing === false) {
    expireMarketingCookies();
  }
  if (prefs.analytics === false) {
    expireAnalyticsCookies();
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(CONSENT_CHANGE_EVENT, {detail: prefs})
    );
  }

  return prefs;
}

/**
 * Persist explicit choices to localStorage AND sync `keploy_consent_choice`
 * via `POST /consent-choice` (with host-only clears + JS fallback) BEFORE
 * dispatching `CONSENT_CHANGE_EVENT` so any revocation reload waits for the
 * cookie sync to settle.
 */
export async function saveConsentPreferencesWithSync(choices, env) {
  const now = env?.now instanceof Date ? env.now : new Date();
  const prefs = {
    version: CONSENT_SCHEMA_VERSION,
    necessary: true,
    analytics: Boolean(choices.analytics),
    marketing: Boolean(choices.marketing),
    functional: Boolean(choices.functional),
    updatedAt: now.toISOString(),
  };

  writeStoredConsentToStorage(prefs, env?.storage);

  if (prefs.marketing === false) {
    expireMarketingCookies(env);
  }
  if (prefs.analytics === false) {
    expireAnalyticsCookies(env);
  }

  const syncResult = await syncConsentChoiceCookie(
    {
      analytics: prefs.analytics,
      marketing: prefs.marketing,
      functional: prefs.functional,
    },
    env
  );

  if (typeof window !== "undefined" && !env) {
    window.dispatchEvent(
      new CustomEvent(CONSENT_CHANGE_EVENT, {detail: prefs})
    );
  }

  return {prefs, syncResult};
}

/**
 * California CPRA "Do Not Sell or Share My Personal Information" handler:
 *   - Scans duplicate cookies and preserves any pre-existing `a0`/`f0` bits
 *     without fabricating `true` for unset categories.
 *   - Clears host-only consent cookies, calls `POST /consent-choice` (with JS
 *     fallback), sets `m0` + `keploy_do_not_sell_share=1`.
 *   - Updates localStorage["cookieConsent"] ONLY if a valid non-legacy record
 *     already exists (preserving analytics & functional).
 *   - Expires marketing cookies (`_fbp`, `_fbc`, `_gcl_*`), leaving `_ga` intact.
 */
export async function applyDoNotSellOrShare(env) {
  const wasMarketingAllowed = isAdsAllowed(undefined, env);
  const existingCookie = parseConsentChoiceCookie(safeReadCookieString(env));
  const stored = readStoredConsent(env?.storage);
  const now = env?.now instanceof Date ? env.now : new Date();

  let updatedStored = stored;
  if (stored && !stored.legacyFailClosed) {
    updatedStored = {
      ...stored,
      analytics: existingCookie.analytics === false ? false : stored.analytics,
      marketing: false,
      functional:
        existingCookie.functional === false ? false : stored.functional,
      updatedAt: now.toISOString(),
    };
    writeStoredConsentToStorage(updatedStored, env?.storage);
  }

  expireMarketingCookies(env);

  const syncResult = await syncConsentChoiceCookie({marketing: false}, env);

  if (typeof window !== "undefined" && !env) {
    window.dispatchEvent(
      new CustomEvent(CONSENT_CHANGE_EVENT, {detail: updatedStored})
    );
  }

  return {
    wasMarketingAllowed,
    syncResult,
  };
}

/**
 * Single-shot on-mount mirror & pending refusal-forward retry:
 *   - If `localStorage["keploy_consent_forward_pending_v1"] === "1"`, recomputes
 *     merged refusal `0` bits from cookies + localStorage. If none remain,
 *     clears the pending flag without posting; otherwise re-POSTs ONLY those
 *     refused `0` bits (never fabricating `true`), clearing the flag only on
 *     HTTP 200 valid JSON with `forward` equal to `"ok"` or `"none"`.
 *   - Otherwise, if `localStorage["cookieConsent"]` holds a refusal not yet
 *     reflected in `keploy_consent_choice`, fires `POST /consent-choice` ONCE
 *     (skipping completely when the cookie already matches).
 */
export async function mirrorLocalRefusalIfNeeded(env) {
  if (!env && mirrorAttempted) {
    return {mirrored: false, reason: "already_attempted"};
  }
  if (!env) {
    mirrorAttempted = true;
  }

  const forwardPending = isConsentForwardPending(env?.storage);
  const stored = readStoredConsent(env?.storage);
  const cookieChoice = parseConsentChoiceCookie(safeReadCookieString(env));

  const localRefused = {};
  if (stored) {
    for (const cat of OPTIONAL_CONSENT_CATEGORIES) {
      if (stored[cat] === false) {
        localRefused[cat] = false;
      }
    }
  }

  const mergedRefused = {...localRefused};
  for (const cat of OPTIONAL_CONSENT_CATEGORIES) {
    if (cookieChoice[cat] === false) {
      mergedRefused[cat] = false;
    }
  }

  const mergedRefusedCategories = Object.keys(mergedRefused);

  if (forwardPending) {
    if (mergedRefusedCategories.length === 0) {
      clearConsentForwardPending(env?.storage);
      return {mirrored: false, reason: "pending_cleared_no_refusal"};
    }
    const syncResult = await syncConsentChoiceCookie(mergedRefused, env);
    return {mirrored: true, reason: "pending_forward_retry", syncResult};
  }

  if (!stored) {
    return {mirrored: false, reason: "no_stored_consent"};
  }

  const localRefusedCategories = Object.keys(localRefused);
  if (localRefusedCategories.length === 0) {
    return {mirrored: false, reason: "no_refusal"};
  }

  const alreadyReflected = localRefusedCategories.every(
    (cat) => cookieChoice[cat] === false
  );
  if (alreadyReflected) {
    return {mirrored: false, reason: "already_reflected"};
  }

  const syncResult = await syncConsentChoiceCookie(mergedRefused, env);
  return {mirrored: true, syncResult};
}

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
    listener(
      event?.detail !== undefined ? event.detail : readStoredConsent(),
      "custom"
    );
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
