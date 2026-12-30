// Sends named GA4 events with the same consent rules as keploy.io (landing
// repo: track() in lib/track.ts), so docs events join the same reports:
//   - nothing is sent when analytics is off;
//   - events linked to Google Ads conversions are held back when ads are off
//     (Marketing off, GPC, or Do Not Sell or Share).
// A no-op when gtag is missing (e.g. `yarn start`), and never throws, so
// analytics can't break the page.
import {
  isAdsAllowed,
  isCategoryAllowed,
} from "./cookieConsent/cookieConsent.js";
import {getCtaClickParams} from "./ctaClickClassify.js";
import {stripAdClickIds} from "./cookieConsent/adClickIds.js";

// Key events in the keploy.io GA4 property that Google Ads can import.
export const ADS_LINKED_EVENTS = new Set(["signup_click", "book_call_click"]);

export function track(event, params = {}) {
  try {
    if (typeof window === "undefined" || typeof window.gtag !== "function") {
      return;
    }
    if (!isCategoryAllowed("analytics")) return;
    const adsAllowed = isAdsAllowed();
    if (ADS_LINKED_EVENTS.has(event) && !adsAllowed) return;
    // With ads off, the destination URL must not carry ad click IDs either.
    const sent =
      !adsAllowed && typeof params.link_url === "string"
        ? {...params, link_url: stripAdClickIds(params.link_url)}
        : params;
    window.gtag("event", event, sent);
  } catch {
    // Analytics must never break the page.
  }
}

// A reader copied an agent prompt. placement says which card it was.
export function trackPromptCopied(placement) {
  if (typeof window === "undefined") return;
  track(
    "agent_prompt_copied",
    getCtaClickParams({
      placement,
      pathname: window.location.pathname,
      search: window.location.search,
    })
  );
}
