import React, {useEffect, useRef, useState} from "react";
import {isBookingLink} from "../ctaClickClassify";
import {
  openCookiePreferences,
  subscribeConsentChange,
} from "../cookieConsent/cookieConsent";
import {
  notifyBookingLead,
  retryWithdrawal,
  sendBookingIntent,
  withdrawBookingIntent,
  withdrawOnLateGpc,
} from "../bookingIntent";
import "./CookieConsent.css";
import "./BookingDialog.css";

// The second click of a double-click on a booking link lands on the dialog, so
// it is ignored for this long.
const DOUBLE_CLICK_MS = 500;

// Same as keploy.io: a link to the demo calendar first asks for an (optional)
// email, so the booking can be matched to this visit. One listener covers every
// booking link, including ones in markdown.
export default function BookingDialog() {
  const [gate, setGate] = useState(null);
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const pressedOnBackdrop = useRef(false);
  const submitted = useRef(false);

  useEffect(() => {
    const onClick = (event) => {
      const link = event.target?.closest?.("a[href]");
      // An SVG <a> has no string href, so only handle HTML links.
      if (!(link instanceof HTMLAnchorElement)) return;
      if (!isBookingLink(link.href)) return;
      // Skip link, or a click that opens a background tab: go straight there.
      if (link.dataset.bookingDirect) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      // Not the primary button, already handled by another listener, or a
      // download: leave the link alone.
      if (event.button !== 0 || event.defaultPrevented) return;
      if (link.hasAttribute("download")) return;
      // Browsers without <dialog> keep the plain link.
      if (typeof window.HTMLDialogElement?.prototype.showModal !== "function") {
        return;
      }
      event.preventDefault();
      submitted.current = false; // a new opening can submit again
      setGate({
        href: link.href,
        // Any named target (_blank, _top, a frame) opens elsewhere, not here.
        newTab: Boolean(link.target) && link.target !== "_self",
        openedAt: Date.now(),
      });
    };
    document.addEventListener("click", onClick, true);
    retryWithdrawal();
    withdrawOnLateGpc();
    const unsubscribe = subscribeConsentChange((choices, source) => {
      if (source === "custom") withdrawBookingIntent(choices);
    });
    return () => {
      document.removeEventListener("click", onClick, true);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!gate || dialogRef.current.open) return;
    dialogRef.current.showModal();
    inputRef.current.focus();
  }, [gate]);

  if (!gate) return null;

  // Closing returns focus to the booking link; onClose then unmounts.
  const close = () => dialogRef.current?.close();

  const onSubmit = (event) => {
    event.preventDefault();
    // Enter pressed twice, or a double click, must not send or open twice.
    if (submitted.current) return;
    submitted.current = true;
    sendBookingIntent(inputRef.current.value);
    notifyBookingLead(inputRef.current.value);
    // Open in the same click, or the browser blocks the new tab. "noopener"
    // would return null even on success, so clear the opener by hand.
    const tab = gate.newTab ? window.open(gate.href, "_blank") : null;
    if (tab) {
      try {
        tab.opener = null;
      } catch {
        // Some browsers refuse this across origins.
      }
    } else {
      window.location.assign(gate.href);
    }
    close();
  };

  return (
    <dialog
      ref={dialogRef}
      className="kbd-dialog"
      aria-labelledby="kbd-title"
      data-testid="booking-dialog"
      onClose={() => setGate(null)}
      onClickCapture={(event) => {
        if (event.detail > 1 && Date.now() - gate.openedAt < DOUBLE_CLICK_MS) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      onPointerDown={(event) => {
        pressedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // The dialog has no padding, so only the backdrop targets it directly.
        // Close only when the press began there too: dragging out of the
        // input over the backdrop must not discard the typed email.
        if (event.target === event.currentTarget && pressedOnBackdrop.current) {
          close();
        }
      }}
    >
      <div className="kbd-body">
        <button
          type="button"
          className="kcc-modal__close kbd-close"
          aria-label="Close booking dialog"
          onClick={close}
        >
          &times;
        </button>
        <h2 id="kbd-title" className="kcc-modal__title">
          Book a Demo
        </h2>
        <p className="kbd-subtitle">Pick a 30-minute slot on Google Calendar</p>

        <form onSubmit={onSubmit}>
          <label htmlFor="kbd-email" className="kbd-label">
            Work email
          </label>
          <input
            ref={inputRef}
            id="kbd-email"
            className="kbd-input"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            placeholder="jane@company.com"
          />
          <p className="kbd-note">
            Enter your work email so our team can follow up and we can tell
            which campaign brought you here. If your choices allow, we also
            report the booked demo to our ad partners. Or skip below.{" "}
            <a
              href="https://keploy.io/legal/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="kcc-link"
            >
              Privacy Policy
            </a>
            {" · "}
            <button
              type="button"
              className="kcc-link kbd-link-btn"
              onClick={() => {
                close();
                openCookiePreferences();
              }}
            >
              Cookie settings
            </button>
          </p>
          <button type="submit" className="kcc-btn kcc-btn--primary kbd-submit">
            Continue to calendar
          </button>
        </form>

        <a
          href={gate.href}
          target={gate.newTab ? "_blank" : undefined}
          rel="noopener noreferrer"
          className="kbd-skip"
          data-booking-direct="true"
          data-cta="none"
          // After the click, so the link is still there when it is followed.
          onClick={() => setTimeout(close, 0)}
        >
          Skip and open calendar directly
        </a>
      </div>
    </dialog>
  );
}
