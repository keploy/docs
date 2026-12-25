import React from "react";

// The "Need help?" line at the end of every docs page, above the footer.
export const KeployCloud = () => {
  return (
    <section id="support" className="kd-support" aria-label="Get help">
      <p className="kd-support__text">
        Need help?{" "}
        <a
          href="https://keploy.io/slack"
          target="_blank"
          rel="noopener noreferrer"
        >
          Join the Slack community
        </a>{" "}
        or{" "}
        <a
          href="https://calendar.app.google/cXVaj6hbMUjvmrnt9"
          data-cta-placement="docs_support"
          target="_blank"
          rel="noopener noreferrer"
        >
          book a demo
        </a>
        .
      </p>
    </section>
  );
};
