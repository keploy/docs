import React from "react";
import Footer from "@theme-original/Footer";
import useRouteContext from "@docusaurus/useRouteContext";
import {openCookiePreferences} from "../../cookieConsent/cookieConsent";
import DoNotSellShareButton from "../../components/DoNotSellShareButton";
import "../../components/CookieConsent.css";

export default function FooterWrapper(props) {
  const routeContext = useRouteContext();
  const isDocsPlugin =
    routeContext?.plugin?.name === "docusaurus-plugin-content-docs";

  // Doc pages hide the global footer via CSS and render their inline footer
  // (including the Cookie settings and Do Not Sell or Share buttons) inside
  // src/theme/DocItem/index.js.
  if (isDocsPlugin) {
    return <Footer {...props} />;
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
        <span className="footer__separators" aria-hidden="true">
          {" · "}
        </span>
        <DoNotSellShareButton className="footer__link-item kcc-footer-btn" />
      </div>
    </div>
  );
}
