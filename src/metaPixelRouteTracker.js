// Client module wiring Docusaurus route updates into the consent-gated
// tracker loader (GA, Clarity, Meta Pixel with LDU, LinkedIn Insight Tag,
// Apollo, and Chatwoot).

import {trackRouteChange} from "./cookieConsent/trackerLoader";

export function onRouteDidUpdate({location, previousLocation}) {
  trackRouteChange({location, previousLocation});
}
