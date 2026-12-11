import {createContext} from "react";

/*
 * The URL of the page a piece of doc content belongs to, when that content is
 * shown somewhere other than its own page (the docs map at /docs/map/ shows
 * pages inside a panel). Components that build a link to "this page", such
 * as the AgentPrompt REFERENCE line, read it before falling back to the
 * current location.
 */
const DocPathContext = createContext(null);

export default DocPathContext;
