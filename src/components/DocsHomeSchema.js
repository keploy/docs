import React from "react";
import Head from "@docusaurus/Head";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import {HOME_PRODUCTS} from "./DocsHome";
import {organizationRef, websiteRef} from "../schema/siteEntities";

// JSON-LD for the docs home (/docs/), moved here from src/pages/index.js when
// the home became the "Overview" doc so it renders with the docs sidebar.
// CollectionPage, not Article: the page is an index of the docs.
// No BreadcrumbList here: the docs theme already emits one for the page, and
// a second one disagreed with it on the trailing slash.
export default function DocsHomeSchema({title, description}) {
  const {siteConfig = {}} = useDocusaurusContext();
  const abs = (url) => {
    if (!url) return null;
    if (/^https?:\/\//.test(url)) return url;
    const base = (siteConfig.url || "").replace(/\/$/, "");
    return `${base}${url.startsWith("/") ? url : `/${url}`}`;
  };
  const docsUrl = abs(siteConfig.baseUrl);
  const collectionPageSchema = docsUrl
    ? {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "@id": docsUrl,
        name: title,
        description,
        url: docsUrl,
        isPartOf: websiteRef,
        publisher: organizationRef,
        mainEntity: {
          "@type": "ItemList",
          name: "Keploy products",
          itemListElement: HOME_PRODUCTS.map((path, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: path.name,
            description: path.description,
            url: abs(path.href),
          })),
        },
      }
    : null;
  return (
    <Head>
      {collectionPageSchema && (
        <script type="application/ld+json">
          {JSON.stringify(collectionPageSchema)}
        </script>
      )}
    </Head>
  );
}
