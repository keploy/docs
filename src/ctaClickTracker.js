// GA4 funnel events for docs visitors, with the same names and params as
// keploy.io, so a docs click lands in the same journey:
//   - signin_click:    a sign-in link into the app (returning users)
//   - signup_click:    any other link to the app entry page (app.keploy.io)
//   - book_call_click: any link to the demo booking calendar. It counts the
//                      click that opens the booking dialog, not a finished
//                      booking (that is call_booked, sent by the api-server)
//
// One delegated capture-phase click listener (plus auxclick for middle-click)
// covers every link, including ones in markdown. It only reads the click (no
// preventDefault) and swallows its own errors, so it never blocks navigation.
// track() applies the consent rules and is a no-op without gtag (dev builds).
//
// Optional markup hooks on (or around) a link:
//   - data-cta="signin"         marks a sign-in link (existing account)
//   - data-cta="none"           opts a link out of tracking
//   - data-cta-placement="..."  stable placement ID sent as cta_placement
import {classifyCta, ctaText, getCtaClickParams} from "./ctaClickClassify";
import {track} from "./track";

function onClick(e) {
  try {
    // auxclick fires for non-primary buttons; only middle-click (opens a new
    // tab) is relevant.
    if (e.type === "auxclick" && e.button !== 1) return;
    const link = e.target?.closest?.("a[href]");
    if (!link) return;
    const text = ctaText(link.getAttribute("aria-label") || link.textContent);
    const event = classifyCta({
      href: link.href,
      text,
      marker: link.closest("[data-cta]")?.getAttribute("data-cta"),
    });
    if (!event) return;

    const placement = link
      .closest("[data-cta-placement]")
      ?.getAttribute("data-cta-placement");
    track(event, {
      link_url: link.href,
      ...getCtaClickParams({
        text,
        placement,
        pathname: window.location.pathname,
        search: window.location.search,
      }),
    });
  } catch {
    // Analytics must never break a click.
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("click", onClick, true);
  document.addEventListener("auxclick", onClick, true);
}
