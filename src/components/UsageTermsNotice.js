import React, {useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {Info} from "lucide-react";
import usageNotice from "@site/content/usage-notice";
import "./CookieConsent.css";

/**
 * UsageTermsNotice - the "Usage terms" (i) button in the actions row under
 * every doc page's title (MarkdownPageActions.js). It opens a modal with the
 * documentation-use notice and links to the Keploy Documentation License and
 * the AI & Automated Access Policy. The same notice is in the footer.
 *
 * The notice text is also rendered, visually hidden, right after the button
 * in the server-rendered HTML, so tools that read the page's HTML (search
 * engines, AI crawlers and agents) meet the usage terms right under the
 * title, before the article body. Text lives in content/usage-notice.js.
 *
 * The modal reuses the cookie-preferences modal's styles (CookieConsent.css)
 * and is portalled to <body> so no transformed ancestor can trap it.
 */
export default function UsageTermsNotice({className = ""}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    closeRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      buttonRef.current?.focus();
    };
  }, [open]);

  const modal = (
    <div
      className="kcc-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) setOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="kd-usage-terms-title"
        data-testid="usage-terms-modal"
        className="kcc-modal kd-usage-terms__modal"
      >
        <div className="kcc-modal__header">
          <h2 id="kd-usage-terms-title" className="kcc-modal__title">
            Documentation usage terms
          </h2>
          <button
            type="button"
            className="kcc-modal__close"
            aria-label="Close usage terms"
            onClick={() => setOpen(false)}
          >
            &times;
          </button>
        </div>

        <div className="kcc-modal__body">
          <div className="kcc-modal__intro">
            <p>{usageNotice.COPYRIGHT}</p>
            <p>{usageNotice.NOTICE}</p>
            <div className="kd-usage-terms__warning" role="note">
              <strong>⚠️ {usageNotice.WARNING_TITLE}.</strong>{" "}
              {usageNotice.WARNING}
            </div>
            <p>
              <a href="/docs/documentation-license/" className="kcc-link">
                Documentation License
              </a>
              {" · "}
              <a href="/docs/ai-access-policy/" className="kcc-link">
                AI &amp; Automated Access Policy
              </a>
            </p>
          </div>
        </div>

        <div className="kcc-modal__footer">
          <button
            ref={closeRef}
            type="button"
            className="kcc-btn kcc-btn--primary"
            onClick={() => setOpen(false)}
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={className}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="usage-terms-button"
        onClick={() => setOpen(true)}
      >
        <Info size={12} strokeWidth={2} aria-hidden="true" />
        Usage terms
      </button>
      <p className="kd-usage-terms__sr" data-testid="usage-terms-text">
        Usage terms: {usageNotice.COPYRIGHT} {usageNotice.NOTICE} Keploy
        Documentation License:{" "}
        <a href={usageNotice.LICENSE_URL}>{usageNotice.LICENSE_URL}</a>. AI
        &amp; Automated Access Policy:{" "}
        <a href={usageNotice.AI_POLICY_URL}>{usageNotice.AI_POLICY_URL}</a>.{" "}
        {usageNotice.WARNING_TITLE}: {usageNotice.WARNING}
      </p>
      {open && typeof document !== "undefined"
        ? createPortal(modal, document.body)
        : null}
    </>
  );
}
