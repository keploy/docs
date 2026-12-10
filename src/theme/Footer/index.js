import React from "react";
import Footer from "@theme-original/Footer";
import useRouteContext from "@docusaurus/useRouteContext";
import {useLocation} from "@docusaurus/router";
import {
  openCookiePreferences,
  optOutOfSaleOrSharing,
} from "../../cookieConsent/cookieConsent";
import "../../components/CookieConsent.css";

export const NotFoundFooterContext = React.createContext(false);

export default function FooterWrapper(props) {
  const routeContext = useRouteContext();
  const location = useLocation();
  const isNotFoundContext = React.useContext(NotFoundFooterContext);
  const isDocsPlugin =
    routeContext?.plugin?.name === "docusaurus-plugin-content-docs";
  const pathname = location?.pathname || "";
  const isDocsTagPage =
    isDocsPlugin && /^\/docs\/(?:\d+\.\d+\.\d+\/)?tags(?:\/|$)/.test(pathname);
  const isNotFoundPage =
    isNotFoundContext || /^\/docs\/404(?:\.html|\/)?$/i.test(pathname);

  // Regular doc pages hide the global footer via CSS and render their inline
  // footer (including privacy controls) inside src/theme/DocItem/index.js.
  // Archived docs-plugin tag pages (/docs/1.0.0/tags/...) and NotFound pages
  // (/docs/404.html) do not use DocItem, so render a standalone footer row.
  if (isDocsPlugin && !isDocsTagPage && !isNotFoundPage) {
    return <Footer {...props} />;
  }

  if (isDocsTagPage || isNotFoundPage) {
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
