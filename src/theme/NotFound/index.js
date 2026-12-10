import React from "react";
import {translate} from "@docusaurus/Translate";
import {PageMetadata} from "@docusaurus/theme-common";
import Layout from "@theme/Layout";
import NotFoundContent from "@theme/NotFound/Content";
import {NotFoundFooterContext} from "@theme/Footer";

export default function Index() {
  const title = translate({
    id: "theme.NotFound.title",
    message: "Page Not Found",
  });
  return (
    <>
      <PageMetadata title={title} />
      <NotFoundFooterContext.Provider value={true}>
        <Layout>
          <NotFoundContent />
        </Layout>
      </NotFoundFooterContext.Provider>
    </>
  );
}
