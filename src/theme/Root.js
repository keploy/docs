import React, {useEffect} from "react";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import BookingDialog from "../components/BookingDialog";
import CookieConsentBanner from "../components/CookieConsentBanner";
import {
  configureTrackers,
  initConsentTrackers,
} from "../cookieConsent/trackerLoader";

export default function Root({children}) {
  const {siteConfig} = useDocusaurusContext();
  configureTrackers(siteConfig?.customFields);

  useEffect(() => {
    configureTrackers(siteConfig?.customFields);
    initConsentTrackers();
  }, [siteConfig]);

  return (
    <>
      {children}
      <CookieConsentBanner />
      <BookingDialog />
    </>
  );
}
