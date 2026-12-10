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

export const DO_NOT_SELL_SHARE_COOKIE_NAME = "keploy_do_not_sell_share";
export const DO_NOT_SELL_SHARE_COOKIE_VALUE = "1";
export const DO_NOT_SELL_SHARE_MAX_AGE = 31536000;
export const DO_NOT_SELL_SHARE_DOMAIN = ".keploy.io";
export const REOPEN_AFTER_OPT_OUT_KEY = "keploy:reopen-dns-confirmation";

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
 * True when hostname is keploy.io or a subdomain of keploy.io, so shared
 * opt-out cookies should also be scoped to Domain=.keploy.io.
 */
export function isKeployDomain(hostname) {
  const normalized = String(hostname || "")
    .trim()
    .toLowerCase();
  return normalized === "keploy.io" || normalized.endsWith(".keploy.io");
}

/**
 * True when the shared cross-subdomain opt-out cookie
 * (`keploy_do_not_sell_share=1`) is present.
 */
export function hasDoNotSellOrShareCookie(cookieString) {
  const raw =
    cookieString !== undefined
      ? String(cookieString || "")
      : typeof document !== "undefined"
      ? document.cookie || ""
      : "";
  if (!raw) return false;
  for (const part of raw.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (
      key === DO_NOT_SELL_SHARE_COOKIE_NAME &&
      val === DO_NOT_SELL_SHARE_COOKIE_VALUE
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Persist the shared cross-subdomain opt-out cookie (`keploy_do_not_sell_share=1`)
 * matching keploy.io and blog.keploy.io.
 */
export function setDoNotSellOrShareCookie(doc, loc) {
  const targetDoc =
    doc !== undefined ? doc : typeof document !== "undefined" ? document : null;
  const targetLoc =
    loc !== undefined
      ? loc
      : typeof window !== "undefined"
      ? window.location
      : null;
  const parts = [
    `${DO_NOT_SELL_SHARE_COOKIE_NAME}=${DO_NOT_SELL_SHARE_COOKIE_VALUE}`,
    "Path=/",
    `Max-Age=${DO_NOT_SELL_SHARE_MAX_AGE}`,
    "SameSite=Lax",
  ];
  if (isKeployDomain(targetLoc?.hostname)) {
    parts.push(`Domain=${DO_NOT_SELL_SHARE_DOMAIN}`);
  }
  if (targetLoc?.protocol === "https:") {
    parts.push("Secure");
  }
  const cookie = parts.join("; ");
  if (targetDoc) {
    targetDoc.cookie = cookie;
  }
  return cookie;
}

/**
 * Clear the opt-out cookie on both host-only and `.keploy.io` scopes so a
 * cookie set by keploy.io or blog.keploy.io does not stick after the user
 * explicitly re-enables Marketing in Cookie Settings.
 */
export function clearDoNotSellOrShareCookie(doc, loc) {
  const targetDoc =
    doc !== undefined ? doc : typeof document !== "undefined" ? document : null;
  const targetLoc =
    loc !== undefined
      ? loc
      : typeof window !== "undefined"
      ? window.location
      : null;
  const baseParts = [
    `${DO_NOT_SELL_SHARE_COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "SameSite=Lax",
  ];
  if (targetLoc?.protocol === "https:") {
    baseParts.push("Secure");
  }
  const hostCookie = baseParts.join("; ");
  const written = [hostCookie];
  if (targetDoc) {
    targetDoc.cookie = hostCookie;
  }
  if (isKeployDomain(targetLoc?.hostname)) {
    const domainCookie = [
      ...baseParts,
      `Domain=${DO_NOT_SELL_SHARE_DOMAIN}`,
    ].join("; ");
    written.push(domainCookie);
    if (targetDoc) {
      targetDoc.cookie = domainCookie;
    }
  }
  return written;
}

/**
 * True when either Global Privacy Control (GPC) or the shared
 * `keploy_do_not_sell_share=1` cookie opts the visitor out of sale/sharing.
 */
export function isSaleOrShareOptOutActive(nav, cookieString) {
  return (
    isGlobalPrivacyControlEnabled(nav) ||
    hasDoNotSellOrShareCookie(cookieString)
  );
}

/**
 * Resolve whether a category is currently allowed on docs.
 * "necessary" is always true; optional categories require explicit v1 consent.
 * When Global Privacy Control (GPC) or `keploy_do_not_sell_share=1` is active,
 * "marketing" is always denied even if stored preferences previously allowed it.
 */
export function isCategoryAllowed(category, stored, nav, cookieString) {
  if (category === "necessary") return true;
  if (!OPTIONAL_CONSENT_CATEGORIES.includes(category)) return false;
  if (
    category === "marketing" &&
    isSaleOrShareOptOutActive(nav, cookieString)
  ) {
    return false;
  }
  const prefs = stored !== undefined ? stored : readStoredConsent();
  return Boolean(prefs && prefs[category] === true);
}

/**
 * Initial switch state when opening the Customize Consent Preferences modal.
 * Before a choice is stored on docs, optional toggles always start unchecked.
 * When GPC or `keploy_do_not_sell_share=1` is active, marketing always starts
 * unchecked.
 */
export function getDefaultModalChoices(stored, nav, cookieString) {
  const marketingOptedOut = isSaleOrShareOptOutActive(nav, cookieString);
  const prefs = stored !== undefined ? stored : readStoredConsent();
  if (prefs) {
    return {
      analytics: prefs.analytics,
      marketing: marketingOptedOut ? false : prefs.marketing,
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
export function hasRevokedAnyCategory(previous, next, nav, cookieString) {
  if (!previous) return false;
  return OPTIONAL_CONSENT_CATEGORIES.some(
    (category) =>
      isCategoryAllowed(category, previous, nav, cookieString) &&
      !isCategoryAllowed(category, next, nav, cookieString)
  );
}

export function saveConsentPreferences(
  choices,
  storage,
  now = new Date(),
  nav,
  options = {}
) {
  const gpcActive = isGlobalPrivacyControlEnabled(nav);
  const targetDoc =
    options.doc !== undefined
      ? options.doc
      : typeof document !== "undefined"
      ? document
      : null;
  const targetLoc =
    options.loc !== undefined
      ? options.loc
      : typeof window !== "undefined"
      ? window.location
      : null;
  const cookieString =
    options.cookieString !== undefined
      ? options.cookieString
      : targetDoc?.cookie || "";
  const dnsActive = hasDoNotSellOrShareCookie(cookieString);

  let marketingAllowed = Boolean(choices.marketing);
  if (gpcActive) {
    marketingAllowed = false;
  } else if (dnsActive) {
    if (marketingAllowed && options.allowClearDoNotSell === true) {
      clearDoNotSellOrShareCookie(targetDoc, targetLoc);
    } else {
      marketingAllowed = false;
    }
  }

  const updatedAt =
    typeof options.preserveUpdatedAt === "string" && options.preserveUpdatedAt
      ? options.preserveUpdatedAt
      : now.toISOString();

  const prefs = {
    version: CONSENT_SCHEMA_VERSION,
    necessary: true,
    analytics: Boolean(choices.analytics),
    marketing: marketingAllowed,
    functional: Boolean(choices.functional),
    updatedAt,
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

/**
 * Record a one-shot sessionStorage flag so the preferences modal reopens with
 * confirmation notice and focus after a sale/sharing opt-out reload.
 */
export function markReopenAfterOptOut(sessionStore) {
  try {
    const store =
      sessionStore !== undefined
        ? sessionStore
        : typeof window !== "undefined"
        ? window.sessionStorage
        : null;
    if (store) {
      store.setItem(REOPEN_AFTER_OPT_OUT_KEY, "1");
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

/**
 * Consume the one-shot reopen flag after a sale/sharing opt-out reload.
 */
export function consumeReopenAfterOptOut(sessionStore) {
  try {
    const store =
      sessionStore !== undefined
        ? sessionStore
        : typeof window !== "undefined"
        ? window.sessionStorage
        : null;
    if (!store) return false;
    const val = store.getItem(REOPEN_AFTER_OPT_OUT_KEY);
    if (val === "1") {
      store.removeItem(REOPEN_AFTER_OPT_OUT_KEY);
      return true;
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }
  return false;
}

/**
 * One-click "Do Not Sell or Share My Personal Information" handler:
 * sets the shared `.keploy.io` opt-out cookie, forces marketing off in stored
 * preferences without fabricating analytics/functional grants or extending
 * their original updatedAt timestamp, reloads to tear down any already-loaded
 * marketing tags (marking the modal to reopen with confirmation), or opens the
 * preferences modal immediately when no reload is needed.
 */
export function optOutOfSaleOrSharing(
  storage,
  now = new Date(),
  nav,
  doc,
  loc,
  sessionStore
) {
  const previous = readStoredConsent(storage, now.getTime());
  const cookieBefore =
    doc !== undefined
      ? doc?.cookie || ""
      : typeof document !== "undefined"
      ? document.cookie || ""
      : "";
  const wasMarketingAllowed = Boolean(
    previous && isCategoryAllowed("marketing", previous, nav, cookieBefore)
  );

  setDoNotSellOrShareCookie(doc, loc);

  if (previous) {
    saveConsentPreferences(
      {
        analytics: previous.analytics,
        marketing: false,
        functional: previous.functional,
      },
      storage,
      now,
      nav,
      {
        doc,
        loc,
        allowClearDoNotSell: false,
        preserveUpdatedAt: previous.updatedAt,
      }
    );
    if (wasMarketingAllowed) {
      markReopenAfterOptOut(sessionStore);
      triggerRevocationReload();
      return;
    }
  }

  openCookiePreferences();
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
