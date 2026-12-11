import React from "react";
import Layout from "@theme/Layout";
import DocsMap from "./DocsMap";
import styles from "./styles.module.css";

/*
 * /docs/map/: the route the docs-map plugin (plugins/docs-map) adds. The
 * plugin passes the graph it built from the product sidebars as `graph`.
 */
export default function DocsMapPage({graph}) {
  return (
    <Layout
      title="Docs map"
      description="Every Keploy doc on one map: Traffic Replay, Universal Mocker and UI Testing, their sections and pages, and the links between them."
      noFooter
      wrapperClassName={styles.wrapper}
    >
      <main className={styles.main}>
        <DocsMap graph={graph} />
      </main>
    </Layout>
  );
}
