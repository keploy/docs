import React, {createContext, useContext} from "react";
import MarkdownPageActions from "@site/src/components/MarkdownPageActions";

/*
 * A page that writes its own `# Title` in the Markdown body gets no title
 * from the DocItem, so the DocItem can't put the "Copy as Markdown" row
 * under it. Instead it hands the row's URL down through this context, and
 * the page's first h1 (src/theme/MDXComponents.js) renders the row right
 * below itself.
 */
const PageActionsContext = createContext(null);

export function PageActionsProvider({mdUrl, children}) {
  // One claim per page: only the first h1 renders the row.
  const value = mdUrl ? {mdUrl, claimed: {current: false}} : null;
  return (
    <PageActionsContext.Provider value={value}>
      {children}
    </PageActionsContext.Provider>
  );
}

export function ActionsAfterTitle() {
  const ctx = useContext(PageActionsContext);
  if (!ctx || ctx.claimed.current) {
    return null;
  }
  ctx.claimed.current = true;
  return <MarkdownPageActions mdUrl={ctx.mdUrl} />;
}
