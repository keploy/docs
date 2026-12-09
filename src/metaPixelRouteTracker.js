// Client module wiring Docusaurus route updates into the consent-gated
// tracker loader. No optional tracker (GA, Clarity, Meta Pixel, LinkedIn
// Insight Tag, Apollo, or Chatwoot) loads until localStorage["cookieConsent"]
// holds explicit v1 consent for its category.

import {trackRouteChange} from "./cookieConsent/trackerLoader";

export function onRouteDidUpdate({location, previousLocation}) {
  trackRouteChange({location, previousLocation});
}
