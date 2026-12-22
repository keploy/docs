import React from "react";
import DefaultNavbarItem from "@theme/NavbarItem/DefaultNavbarItem";
import {Map as MapIcon} from "lucide-react";

/*
 * The docs map in the navbar: a 36px icon button next to Slack and GitHub
 * on desktop, and a named row in the mobile sidebar. It links to the route
 * the docs-map plugin adds (plugins/docs-map), so it is a plain doc link
 * with Docusaurus's active state when you are on the map.
 */
export default function DocsMapNavbarItem({mobile, ...props}) {
  return (
    <DefaultNavbarItem
      {...props}
      mobile={mobile}
      aria-label="Docs map"
      title={mobile ? undefined : "Docs map"}
      label={
        <>
          <MapIcon aria-hidden="true" size={20} strokeWidth={2} />
          {mobile && <span>Docs map</span>}
        </>
      }
    />
  );
}
