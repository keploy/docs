// Pure helpers for the GA4 funnel CTA events (signin_click, signup_click,
// book_call_click). Mirrors the keploy.io tracker (landing repo:
// components/layout/CtaClickTracker.tsx and getCtaClickParams in lib/track.ts)
// so docs clicks join the same funnel. No DOM access, so it runs under plain
// node too. Wired up by src/ctaClickTracker.js.

// A link to the app's entry page counts as signup_click unless marked
// data-cta="signin" (existing account) or data-cta="none" (informational).
// Unlike keploy.io, the docs mostly link deep into the app (recordings, test
// reports, settings) for existing users, so those links send no event and
// can't inflate the signup_click key event.
export const APP_HOST = "app.keploy.io";
const APP_ENTRY_PATHS = ["/", "/signin"];
// Only the demo booking calendar; other calendars are excluded.
export const BOOKING_LINK = "https://calendar.app.google/cXVaj6hbMUjvmrnt9";
const BOOKING_URL = new URL(BOOKING_LINK);
// Fallback for sign-in links that lack data-cta="signin".
const SIGNIN_TEXT = /^(sign|log)\s?in$/i;
export const MAX_TEXT = 60;

// Same host and exact path, so another calendar whose ID merely starts with
// the demo calendar's ID is not matched. A trailing slash is allowed.
function isBookingUrl(url) {
  return (
    url.hostname === BOOKING_URL.hostname &&
    url.pathname.replace(/(.)\/$/, "$1") === BOOKING_URL.pathname
  );
}

export function isBookingLink(href) {
  try {
    return isBookingUrl(new URL(href));
  } catch {
    return false;
  }
}

// href must be absolute (an anchor's resolved .href). marker is the nearest
// data-cta value, if any.
export function classifyCta({href, text = "", marker}) {
  let url;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (marker === "none") return null;
  if (url.hostname === APP_HOST) {
    if (!APP_ENTRY_PATHS.includes(url.pathname.replace(/(.)\/$/, "$1"))) {
      return null;
    }
    return marker === "signin" || SIGNIN_TEXT.test(text)
      ? "signin_click"
      : "signup_click";
  }
  if (isBookingUrl(url)) return "book_call_click";
  return null;
}

// Visible label of the CTA (aria-label wins over text content). Long text (a
// link wrapping a whole card) is dropped rather than sent as a
// high-cardinality junk value.
export function ctaText(label) {
  const text = (label || "").replace(/\s+/g, " ").trim();
  return text && text.length <= MAX_TEXT ? text : undefined;
}

// Shared params for the funnel CTA events. cta_text and cta_placement are sent
// only when known; ref is the internal placement param on the current URL.
export function getCtaClickParams({text, placement, pathname, search}) {
  const ref = new URLSearchParams(search || "").get("ref") || "";
  return {
    ...(text ? {cta_text: text} : {}),
    ...(placement ? {cta_placement: placement} : {}),
    page_path: pathname,
    ...(ref ? {ref} : {}),
  };
}
