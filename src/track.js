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
import {gaClientId, gaSessionId} from "./bookingIntent.js";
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

// Sends an event to Keploy's own telemetry, which the docs already load when
// analytics is on (loadKeployTelemetry in cookieConsent/trackerLoader.js). Its
// SDK adds the visitor ID (kp_vid) and the page path. Until the SDK has loaded,
// events wait in keployTrack.q, which it replays. The server accepts only the
// event names it knows and rejects any other, so reuse one of those.
function trackFirstParty(event, props) {
  try {
    if (typeof window === "undefined") return;
    if (!isCategoryAllowed("analytics")) return;
    if (typeof window.keployTrack !== "function") {
      const q = [];
      window.keployTrack = Object.assign((...args) => void q.push(args), {q});
    }
    window.keployTrack(event, props);
  } catch {
    // Analytics must never break the page.
  }
}

// A reader copied an agent prompt. placement says which card it was; token is
// the onboarding token in the copied text (see promptToken.js), if any.
//
// GA4 gets agent_prompt_copied, without the token. Keploy's telemetry gets the
// copy as cta_clicked with cta "agent_prompt" and the token, because the keploy
// CLI reports the same token there: that is what links the visitor to their
// install, sign-in and first replay. The GA IDs let the GA4 visit be matched to
// the same copy.
export function trackPromptCopied(placement, token) {
  if (typeof window === "undefined") return;
  const params = getCtaClickParams({
    placement,
    pathname: window.location.pathname,
    search: window.location.search,
  });
  track("agent_prompt_copied", params);
  if (!token) return;
  const clientId = gaClientId(document.cookie);
  const sessionId = gaSessionId(document.cookie);
  trackFirstParty("cta_clicked", {
    cta: "agent_prompt",
    placement,
    ...(params.ref ? {ref: params.ref} : {}),
    onboarding_token: token,
    ...(clientId ? {ga_client_id: clientId} : {}),
    ...(sessionId ? {ga_session_id: sessionId} : {}),
  });
}
