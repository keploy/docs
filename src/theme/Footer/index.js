import React from "react";
import Footer from "@theme-original/Footer";
import useRouteContext from "@docusaurus/useRouteContext";
import {useLocation} from "@docusaurus/router";
import {
  openCookiePreferences,
  optOutOfSaleOrSharing,
} from "../../cookieConsent/cookieConsent";
import "../../components/CookieConsent.css";

export default function FooterWrapper(props) {
  const routeContext = useRouteContext();
  const location = useLocation();
  const isDocsPlugin =
    routeContext?.plugin?.name === "docusaurus-plugin-content-docs";
  const isDocsTagPage =
    isDocsPlugin &&
    /^\/docs\/(?:\d+\.\d+\.\d+\/)?tags(?:\/|$)/.test(location?.pathname || "");

  // Regular doc pages hide the global footer via CSS and render their inline
  // footer (including the Cookie settings button) inside src/theme/DocItem/index.js.
  // Archived docs-plugin tag pages (/docs/1.0.0/tags/...) do not use DocItem,
  // so render a standalone Cookie settings footer row for them.
  if (isDocsPlugin && !isDocsTagPage) {
    return <Footer {...props} />;
  }

  if (isDocsTagPage) {
    return (
      <div className="kcc-tags-footer">
        <Footer {...props} />
        <div className="kcc-footer-row kcc-footer-row--tags">
          <button
            type="button"
            data-testid="footer-cookie-settings"
            className="footer__link-item kcc-footer-btn"
            onClick={openCookiePreferences}
          >
            Cookie settings
          </button>
          <span className="kcc-footer-sep" aria-hidden="true">
            |
          </span>
          <button
            type="button"
            data-testid="footer-do-not-sell"
            className="footer__link-item kcc-footer-btn"
            onClick={() => optOutOfSaleOrSharing()}
          >
            Do Not Sell or Share My Personal Information
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="kcc-global-footer">
      <Footer {...props} />
      <div className="kcc-footer-row">
        <button
          type="button"
          data-testid="footer-cookie-settings"
          className="footer__link-item kcc-footer-btn"
          onClick={openCookiePreferences}
        >
          Cookie settings
        </button>
        <span className="kcc-footer-sep" aria-hidden="true">
          |
        </span>
        <button
          type="button"
          data-testid="footer-do-not-sell"
          className="footer__link-item kcc-footer-btn"
          onClick={() => optOutOfSaleOrSharing()}
        >
          Do Not Sell or Share My Personal Information
        </button>
      </div>
    </div>
  );
}
