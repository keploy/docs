import React from "react";
import Link from "@docusaurus/Link";

// A small grid of "where to go next" cards. Plain links styled with Infima
// variables, so they follow the light and dark themes and need no icons.
//
// <NextSteps items={[{title, description, href}, ...]} />
export default function NextSteps({items, title = "Next steps"}) {
  return (
    <section style={{margin: "1.5rem 0 2rem"}}>
      {title && <h2>{title}</h2>}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "12px",
        }}
      >
        {items.map((it) => (
          <Link
            key={it.href}
            to={it.href}
            className="next-step-card"
            style={{
              display: "block",
              border: "1px solid var(--ifm-color-emphasis-300)",
              borderRadius: "10px",
              padding: "14px 16px",
              color: "inherit",
              textDecoration: "none",
              background: "var(--ifm-background-surface-color)",
            }}
          >
            <strong style={{display: "block", marginBottom: 4}}>
              {it.title} →
            </strong>
            <span
              style={{
                fontSize: "0.9rem",
                color: "var(--ifm-color-emphasis-700)",
              }}
            >
              {it.description}
            </span>
          </Link>
        ))}
      </div>
      <style>{`.next-step-card:hover{border-color:var(--ifm-color-primary)!important}`}</style>
    </section>
  );
}
