/**
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from "react";
import clsx from "clsx";
import {ThemeClassNames} from "@docusaurus/theme-common";
import {useSidebarBreadcrumbs} from "@docusaurus/plugin-content-docs/client";
import {useHomePageRoute} from "@docusaurus/theme-common/internal";
import {useLocation} from "@docusaurus/router";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Link from "@docusaurus/Link";
import {translate} from "@docusaurus/Translate";
import Head from "@docusaurus/Head";
import HomeBreadcrumbItem from "@theme/DocBreadcrumbs/Items/Home";

import styles from "./styles.module.css";

function BreadcrumbsItemLink({children, href, isLast}) {
  const className = "breadcrumbs__link";
  if (isLast) {
    return <span className={className}>{children}</span>;
  }
  return href ? (
    <Link className={className} href={href}>
      <span>{children}</span>
    </Link>
  ) : (
    <span className={className}>{children}</span>
  );
}

function BreadcrumbsItem({children, active}) {
  return (
    <li
      className={clsx("breadcrumbs__item", {
        "breadcrumbs__item--active": active,
      })}
    >
      {children}
    </li>
  );
}

export default function DocBreadcrumbs() {
  const breadcrumbs = useSidebarBreadcrumbs();
  const homePageRoute = useHomePageRoute();
  const {siteConfig} = useDocusaurusContext();
  const {pathname} = useLocation();

  // Previously this component early-returned when useSidebarBreadcrumbs()
  // returned null/undefined, which caused glossary and reference pages
  // not in the sidebar config to ship with zero BreadcrumbList schema.
  // Treat null/undefined as "no sidebar trail, emit Home + Docs schema
  // anyway" so AI crawlers always get a hierarchy signal.
  const sidebarTrail = Array.isArray(breadcrumbs) ? breadcrumbs : [];

  // Sidebar hrefs come without the trailing slash, and those URLs 302 on S3.
  const withTrailingSlash = (path) => {
    if (siteConfig?.trailingSlash !== true) {
      return path;
    }
    const cut = path.search(/[?#]/);
    const cleanPath = cut === -1 ? path : path.slice(0, cut);
    const rest = cut === -1 ? "" : path.slice(cut);
    if (cleanPath.endsWith("/") || cleanPath.split("/").pop().includes(".")) {
      return path;
    }
    return `${cleanPath}/${rest}`;
  };

  const toAbsoluteUrl = (baseUrl, url) => {
    if (!url) {
      return null;
    }
    if (url.startsWith("http://") || url.startsWith("https://")) {
      return url;
    }
    const trimmedBase = baseUrl?.replace(/\/$/, "") ?? "";
    const normalizedPath = url.startsWith("/") ? url : `/${url}`;
    return `${trimmedBase}${withTrailingSlash(normalizedPath)}`;
  };

  const breadcrumbItems = [];
  const pushBreadcrumbItem = (item) => {
    if (!item?.item || !item?.name) {
      return;
    }
    if (breadcrumbItems.some((existing) => existing.item === item.item)) {
      return;
    }
    breadcrumbItems.push(item);
  };

  if (siteConfig?.url) {
    pushBreadcrumbItem({name: "Home", item: siteConfig.url});
  }

  if (siteConfig?.url && siteConfig?.baseUrl) {
    const docsUrl = toAbsoluteUrl(siteConfig.url, siteConfig.baseUrl);
    if (docsUrl && docsUrl !== siteConfig.url) {
      pushBreadcrumbItem({name: "Docs", item: docsUrl});
    }
  }

  if (sidebarTrail.length > 0) {
    sidebarTrail.forEach((crumb, index) => {
      const isLast = index === sidebarTrail.length - 1;
      const href =
        crumb.type === "category" && crumb.linkUnlisted
          ? undefined
          : crumb.href || (isLast ? pathname : null);
      const absoluteUrl = toAbsoluteUrl(siteConfig?.url, href);
      if (!absoluteUrl) {
        return;
      }
      pushBreadcrumbItem({
        name: crumb.label,
        item: absoluteUrl,
      });
    });
  }

  const breadcrumbSchema =
    breadcrumbItems.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: breadcrumbItems.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.name,
            item: item.item,
          })),
        }
      : null;

  return (
    <>
      {breadcrumbSchema && (
        <Head>
          <script type="application/ld+json">
            {JSON.stringify(breadcrumbSchema)}
          </script>
        </Head>
      )}
      {sidebarTrail.length > 0 && (
        <nav
          className={clsx(
            ThemeClassNames.docs.docBreadcrumbs,
            styles.breadcrumbsContainer
          )}
          aria-label={translate({
            id: "theme.docs.breadcrumbs.navAriaLabel",
            message: "Breadcrumbs",
            description: "The ARIA label for the breadcrumbs",
          })}
        >
          <ul className="breadcrumbs">
            {homePageRoute && <HomeBreadcrumbItem />}
            {sidebarTrail.map((item, idx) => {
              const isLast = idx === sidebarTrail.length - 1;
              const href =
                item.type === "category" && item.linkUnlisted
                  ? undefined
                  : item.href;
              return (
                <BreadcrumbsItem key={idx} active={isLast}>
                  <BreadcrumbsItemLink href={href} isLast={isLast}>
                    {item.label}
                  </BreadcrumbsItemLink>
                </BreadcrumbsItem>
              );
            })}
          </ul>
        </nav>
      )}
    </>
  );
}
