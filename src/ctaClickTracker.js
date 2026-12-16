// GA4 funnel events for docs visitors, with the same names and params as
// keploy.io, so a docs click lands in the same journey:
//   - signin_click:    a sign-in link into the app (returning users)
//   - signup_click:    any other link to the app entry page (app.keploy.io)
//   - book_call_click: any link to the demo booking calendar
//
// One delegated capture-phase click listener (plus auxclick for middle-click)
// covers every link, including ones in markdown. It only reads the click (no
// preventDefault) and swallows its own errors, so it never blocks navigation.
// gtag only exists on production builds (plugin-google-gtag), so this is a
// no-op in dev.
//
// Optional markup hooks on (or around) a link:
//   - data-cta="signin"         marks a sign-in link (existing account)
//   - data-cta="none"           opts a link out of tracking
//   - data-cta-placement="..."  stable placement ID sent as cta_placement
import {classifyCta, ctaText, getCtaClickParams} from "./ctaClickClassify.js";
import {
  isAdsAllowed,
  isCategoryAllowed,
} from "./cookieConsent/cookieConsent.js";

/**
 * Key events linked to Google Ads conversion measurement on G-TLL6DW2H6N.
 * Because gtag.js forwards these key events to Google Ads conversion endpoints
 * even when Consent Mode v2 marks ad_storage denied (cookieless pings), they
 * must not be sent through gtag() unless advertising signals are permitted.
 */
export const ADS_LINKED_EVENTS = new Set([
  "trial_form_submitted",
  "book_call_click",
  "conversion_event_book_appointment_1",
  "signup_click",
]);

/** Ad click identifier query/event parameters stripped whenever ads are disallowed. */
export const AD_CLICK_ID_KEYS = new Set([
  "gclid",
  "fbclid",
  "gbraid",
  "wbraid",
  "msclkid",
]);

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

export function handleCtaClick(e) {
  try {
    // auxclick fires for non-primary buttons; only middle-click (opens a new
    // tab) is relevant.
    if (e.type === "auxclick" && e.button !== 1) return;
    if (!isCategoryAllowed("analytics") || typeof window.gtag !== "function") {
      return;
    }
    const link = e.target?.closest?.("a[href]");
    if (!link) return;
    const text = ctaText(link.getAttribute("aria-label") || link.textContent);
    const event = classifyCta({
      href: link.href,
      text,
      marker: link.closest("[data-cta]")?.getAttribute("data-cta"),
    });
    if (!event) return;

    const adsAllowed = isAdsAllowed();
    if (ADS_LINKED_EVENTS.has(event) && !adsAllowed) {
      return;
    }

    const placement = link
      .closest("[data-cta-placement]")
      ?.getAttribute("data-cta-placement");
    const rawParams = {
      link_url: adsAllowed ? link.href : stripAdClickIdsFromUrl(link.href),
      ...getCtaClickParams({
        text,
        placement,
        pathname: window.location.pathname,
        search: window.location.search,
      }),
    };
    const safeParams = adsAllowed ? rawParams : stripAdClickIdParams(rawParams);
    window.gtag("event", event, safeParams);
  } catch {
    // Analytics must never break a click.
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("click", handleCtaClick, true);
  document.addEventListener("auxclick", handleCtaClick, true);
}
