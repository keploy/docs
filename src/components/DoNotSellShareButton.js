import React, {useCallback, useState} from "react";
import {
  applyDoNotSellOrShare,
  triggerRevocationReload,
} from "../cookieConsent/cookieConsent";

export default function DoNotSellShareButton({className}) {
  const [saved, setSaved] = useState(false);

  const handleClick = useCallback(async () => {
    const result = await applyDoNotSellOrShare();
    setSaved(true);
    if (result.wasMarketingAllowed) {
      triggerRevocationReload();
    }
  }, []);

  return (
    <>
      <button
        type="button"
        data-testid="footer-do-not-sell-share"
        className={className}
        onClick={handleClick}
      >
        Do Not Sell or Share My Personal Information
      </button>
      {saved && (
        <span
          role="status"
          data-testid="dnss-confirmation"
          className="kcc-dnss-status"
        >
          Opt-out saved
        </span>
      )}
    </>
  );
}
