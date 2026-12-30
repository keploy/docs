// Links a "Book a call" click to the booking made on Google Calendar, the same
// way keploy.io does (landing repo: lib/booking-intent.ts). The visitor's email,
// consent and, when analytics is on, GA client ID go to the api-server, which
// matches the booking by email and sends GA4 `call_booked`.
import {
  isAdsAllowed,
  isCategoryAllowed,
  isDoNotSellOrShareEnabled,
  isGlobalPrivacyControlEnabled,
  readStoredConsent,
} from "./cookieConsent/cookieConsent.js";
import {AD_CLICK_ID_KEYS} from "./cookieConsent/adClickIds.js";

const API_BASE_URL = "https://api.keploy.io";
export const BOOKING_INTENT_URL = `${API_BASE_URL}/public/booking-intent`;
// keploy.io route (landing repo) that forwards the email to Google Chat and
// holds the webhook secret. Same origin as the docs in production, so the path
// is relative on purpose: an absolute URL would need CORS. On previews and
// `yarn serve` the route does not exist and the alert is skipped.
export const BOOKING_LEAD_PATH = "/book-a-call/submit";
const DOCS_PENDING_PREFIX = '{"id":"docs-';
export const CONSENT_CHOICE_URL = `${API_BASE_URL}/public/consent-choice`;

// localStorage keys shared with keploy.io (same origin). keploy.io retries a
// pending refusal on its next page load.
export const BOOKING_INTENT_AT_KEY = "keploy_booking_intent_at";
export const GPC_MIRRORED_KEY = "keploy_booking_intent_gpc_mirrored_at";
export const PENDING_CONSENT_KEY = "keploy_pending_consent_choice";
// How long the api-server keeps a booking intent.
const BOOKING_INTENT_TTL_MS = 8 * 24 * 60 * 60 * 1000;

// keploy.io's GA4 property, G-TLL6DW2H6N.
const GA_SESSION_COOKIE = "_ga_TLL6DW2H6N";
// The same click IDs GA4 strips, plus Meta's `fbc` cookie value.
const AD_CLICK_FIELDS = [...AD_CLICK_ID_KEYS, "fbc"];

export function readCookie(cookies, name) {
  for (const part of (cookies || "").split(";")) {
    const eq = part.indexOf("=");
    if (eq <= 0 || part.slice(0, eq).trim() !== name) continue;
    const value = part.slice(eq + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return "";
}

// "GA1.1.123.456" -> "123.456"
export function gaClientId(cookies) {
  const match = /^GA\d+\.\d+\.(\d{1,20}\.\d{1,20})$/.exec(
    readCookie(cookies, "_ga")
  );
  return match ? match[1] : "";
}

// "GS1.1.<id>.…" or "GS2.1.s<id>$…" -> "<id>"
export function gaSessionId(cookies) {
  const match =
    /^(?:GS1\.\d+\.|GS2\.\d+\.(?:[^$]*\$)*?s)(\d{1,20})(?=[.$]|$)/.exec(
      readCookie(cookies, GA_SESSION_COOKIE)
    );
  return match ? match[1] : "";
}

// The campaign visits keploy.io stored in kp_attr: {first, last}.
function campaignTouches(cookies, withAdClickIds) {
  let stored;
  try {
    stored = JSON.parse(readCookie(cookies, "kp_attr"));
  } catch {
    return {};
  }
  const touches = {};
  for (const key of ["first", "last"]) {
    const touch = stored?.[key];
    if (!touch || typeof touch !== "object" || Array.isArray(touch)) continue;
    const copy = {...touch};
    if (!withAdClickIds) AD_CLICK_FIELDS.forEach((field) => delete copy[field]);
    if (Object.keys(copy).length > 0) touches[key] = copy;
  }
  return touches;
}

export function buildBookingIntent(
  email,
  {
    cookies = document.cookie,
    stored = readStoredConsent(),
    gpc = isGlobalPrivacyControlEnabled(),
    doNotSell = isDoNotSellOrShareEnabled(),
  } = {}
) {
  const consent = {stored, gpc, doNotSell};
  const analytics = isCategoryAllowed("analytics", consent);
  const ads = isAdsAllowed(consent);
  // Keploy's own visitor ID, always sent so a later opt-out can find this
  // record. It is never passed to a third party.
  const visitorId = readCookie(cookies, "kp_vid");

  const attribution = {};
  if (analytics) {
    Object.assign(attribution, campaignTouches(cookies, ads));
    const clientId = gaClientId(cookies);
    const sessionId = gaSessionId(cookies);
    if (clientId) attribution.gaClientId = clientId;
    if (sessionId) attribution.gaSessionId = sessionId;
  }
  const fbp = ads ? readCookie(cookies, "_fbp") : "";
  if (fbp) attribution.fbp = fbp;

  return {
    email: email.trim(),
    analyticsConsent: analytics,
    marketingConsent: ads,
    source: stored ? "choice" : "default",
    ...(doNotSell ? {doNotSellOrShare: true} : {}),
    ...(gpc ? {gpc: true} : {}),
    ...(visitorId ? {visitorId} : {}),
    ...(Object.keys(attribution).length > 0 ? {attribution} : {}),
  };
}

// keepalive lets the request finish while the page navigates or reloads.
function post(url, body) {
  return fetch(url, {
    method: "POST",
    credentials: "include",
    keepalive: true,
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(body),
  });
}

// Not awaited, and never throws: a failed request must not stop the booking.
export function sendBookingIntent(email) {
  try {
    post(BOOKING_INTENT_URL, buildBookingIntent(email)).catch(() => {});
    window.localStorage.setItem(BOOKING_INTENT_AT_KEY, String(Date.now()));
  } catch {
    // Attribution is best effort.
  }
}

// Alerts the team's Google Chat space. Separate from sendBookingIntent, so
// either can fail without affecting the other or the booking.
export function notifyBookingLead(email) {
  try {
    post(BOOKING_LEAD_PATH, {
      email: email.trim(),
      page: window.location.pathname,
    }).catch(() => {});
  } catch {
    // The alert is best effort.
  }
}

// Kept in localStorage until the api-server confirms it: turning a category off
// reloads the page, which usually loses the reply.
// Dropped on success, or on a 400 or 422: the body itself is rejected, so
// resending can never work. Any other failure (404 mid-deploy, 403 from a
// WAF, 5xx) keeps the refusal, so an opt-out is not lost.
function sendRefusal(store, pending) {
  let body;
  try {
    body = JSON.parse(pending).body;
  } catch {
    // A truncated record can never be sent: remove it, or it is parsed (and
    // fails) on every page load.
    if (store.getItem(PENDING_CONSENT_KEY) === pending) {
      store.removeItem(PENDING_CONSENT_KEY);
    }
    return;
  }
  post(CONSENT_CHOICE_URL, body)
    .then((res) => {
      const rejected = res.status === 400 || res.status === 422;
      if (
        (res.ok || rejected) &&
        store.getItem(PENDING_CONSENT_KEY) === pending
      ) {
        store.removeItem(PENDING_CONSENT_KEY);
      }
    })
    .catch(() => {});
}

// A visitor who gave their email and then turns Analytics or Marketing off in
// the docs: tell the api-server, so it stops using that booking intent. Only
// refusals are sent, so this can never undo an opt-out made elsewhere.
export function withdrawBookingIntent(choices, now = Date.now()) {
  try {
    const store = window.localStorage;
    const body = {};
    if (choices?.analytics === false) body.analytics = false;
    if (choices?.marketing === false) body.marketing = false;
    // The key is shared with keploy.io: only touch it when it is empty or the
    // docs wrote it, so a refusal keploy.io has not sent yet is kept.
    const existing = store.getItem(PENDING_CONSENT_KEY);
    const ownsKey = !existing || existing.startsWith(DOCS_PENDING_PREFIX);
    if (Object.keys(body).length === 0) {
      // Opted back in: an older refusal must not be retried over this choice.
      if (ownsKey) store.removeItem(PENDING_CONSENT_KEY);
      return;
    }
    const sentAt = Number(store.getItem(BOOKING_INTENT_AT_KEY));
    if (!sentAt || now - sentAt > BOOKING_INTENT_TTL_MS) return;
    let theirs = null;
    if (!ownsKey) {
      // keploy.io's record is waiting to be sent, and it retries only its own
      // body. Add the docs refusal to that body and send it now, so neither is
      // lost. A record the docs do not recognise is left alone (keploy.io
      // owns it): the refusal is sent directly and nothing is written.
      // That refusal is not retried, so if keploy.io changes its record format
      // (landing repo: lib/booking-intent.ts), change this check with it.
      try {
        const parsed = JSON.parse(existing);
        if (parsed && typeof parsed.body === "object" && parsed.body) {
          theirs = parsed;
        }
      } catch {
        // Not JSON: treated as unrecognised below.
      }
      if (!theirs) {
        post(CONSENT_CHOICE_URL, body).catch(() => {});
        return;
      }
    }
    // The id only marks the record as the docs' own (see DOCS_PENDING_PREFIX);
    // it is not sent to the api-server.
    const pending = theirs
      ? JSON.stringify({...theirs, body: {...theirs.body, ...body}})
      : JSON.stringify({id: `docs-${now}`, body});
    store.setItem(PENDING_CONSENT_KEY, pending);
    sendRefusal(store, pending);
  } catch {
    // Storage may be blocked.
  }
}

// On page load: resend a refusal the docs saved but never saw confirmed.
export function retryWithdrawal() {
  try {
    const store = window.localStorage;
    const pending = store.getItem(PENDING_CONSENT_KEY);
    if (!pending?.startsWith(DOCS_PENDING_PREFIX)) return;
    // Give up on a refusal older than the booking intent it withdraws.
    const savedAt = Number(/^\{"id":"docs-(\d+)"/.exec(pending)?.[1]);
    if (savedAt && Date.now() - savedAt > BOOKING_INTENT_TTL_MS) {
      store.removeItem(PENDING_CONSENT_KEY);
      return;
    }
    sendRefusal(store, pending);
  } catch {
    // Storage may be blocked.
  }
}

// On page load: Global Privacy Control turned on after the visitor gave their
// email withdraws the ads consent sent with it. Same as keploy.io's
// mirrorLateGpcIfPendingBookingIntent, and marked done in the same key, so
// whichever site loads first sends it, once.
export function withdrawOnLateGpc(now = Date.now()) {
  try {
    if (!isGlobalPrivacyControlEnabled()) return;
    const store = window.localStorage;
    const sentAt = store.getItem(BOOKING_INTENT_AT_KEY);
    if (!Number(sentAt) || now - Number(sentAt) > BOOKING_INTENT_TTL_MS) return;
    if (store.getItem(GPC_MIRRORED_KEY) === sentAt) return;
    post(CONSENT_CHOICE_URL, {marketing: false})
      .then((res) => {
        // A 400 or 422 will never be accepted: do not resend it every load.
        if (res.ok || res.status === 400 || res.status === 422) {
          store.setItem(GPC_MIRRORED_KEY, sentAt);
        }
      })
      .catch(() => {});
  } catch {
    // Storage may be blocked.
  }
}
