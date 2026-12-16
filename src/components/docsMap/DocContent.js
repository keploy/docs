import React, {startTransition, useEffect, useState} from "react";
import Heading from "@theme/Heading";
import MDXContent from "@theme/MDXContent";
import {DocProvider} from "@docusaurus/plugin-content-docs/client";
import registry from "@generated/registry";
import routesChunkNames from "@generated/routesChunkNames";
import {
  InterfaceSwitch,
  InterfaceSetProvider,
  interfaceSetFrom,
} from "@site/src/components/docs/InterfaceMode";
import DocPathContext from "@site/src/components/docs/DocPathContext";
import styles from "./styles.module.css";

/*
 * A docs page's own content, shown inside the map's panel.
 *
 * Every docs route already has its compiled MDX as a lazy chunk; the route
 * table (routesChunkNames) says which chunk holds the `content` of which
 * URL, and the registry knows how to load it. Loading that chunk gives the
 * same component the docs page renders, so the panel shows the page itself,
 * not a copy, and it stays in step with the docs automatically.
 */

const cache = new Map();

function chunkFor(permalink) {
  const prefix = `${permalink}-`;
  for (const key of Object.keys(routesChunkNames)) {
    if (
      key.startsWith(prefix) &&
      key.indexOf("-", prefix.length) === -1 &&
      routesChunkNames[key].content
    ) {
      return routesChunkNames[key].content;
    }
  }
  return null;
}

export function loadDoc(permalink) {
  if (!permalink) return Promise.reject(new Error("No page"));
  if (cache.has(permalink)) return cache.get(permalink);
  const name = chunkFor(permalink);
  const entry = name && registry[name];
  if (!entry) {
    const failed = Promise.reject(new Error(`No content for ${permalink}`));
    failed.catch(() => {});
    return failed;
  }
  const promise = entry[0]().then((mod) => {
    const Content = mod.default;
    // The same step Docusaurus's ComponentCreator takes: front matter,
    // metadata and toc are named exports, the doc components read them as
    // properties of the default export.
    Object.keys(mod)
      .filter((key) => key !== "default")
      .forEach((key) => {
        Content[key] = mod[key];
      });
    return Content;
  });
  cache.set(permalink, promise);
  promise.catch(() => cache.delete(permalink));
  return promise;
}

class Boundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {failed: false};
  }

  static getDerivedStateFromError() {
    return {failed: true};
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Skeleton() {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      <span style={{width: "70%", height: 28}} />
      <span style={{width: "95%"}} />
      <span style={{width: "88%"}} />
      <span style={{width: "60%"}} />
      <span style={{width: "100%", height: 90, marginTop: 18}} />
      <span style={{width: "92%"}} />
      <span style={{width: "80%"}} />
    </div>
  );
}

export default function DocContent({permalink, title}) {
  const [state, setState] = useState({
    permalink: null,
    Content: null,
    error: null,
  });

  useEffect(() => {
    let live = true;
    // A whole docs page is a large tree to render, and it arrives while the
    // panel and the map are still animating. As a transition React renders it
    // in slices between frames, so the animation doesn't stall for it.
    const show = (next) =>
      live && startTransition(() => setState({permalink, ...next}));
    loadDoc(permalink).then(
      (Content) => show({Content, error: null}),
      (error) => show({Content: null, error})
    );
    return () => {
      live = false;
    };
  }, [permalink]);

  const fallback = (
    <p className={styles.docFallback}>
      This page can't be shown inside the map.{" "}
      <a href={permalink} target="_self" data-map-skip="">
        Open {title || "the page"}
      </a>
      .
    </p>
  );

  if (state.permalink !== permalink) return <Skeleton />;
  if (state.error || !state.Content) return fallback;

  const {Content} = state;
  const {frontMatter = {}, metadata = {}} = Content;
  const interfaceSet = interfaceSetFrom(frontMatter.interface_switch);
  const shouldAddTitle =
    !frontMatter.hide_title && typeof Content.contentTitle === "undefined";
  const body = (
    <MDXContent>
      <Content />
    </MDXContent>
  );

  return (
    <Boundary fallback={fallback}>
      <DocPathContext.Provider value={permalink}>
        <DocProvider content={Content}>
          <div className={`theme-doc-markdown markdown ${styles.markdown}`}>
            {shouldAddTitle && (
              <header>
                <Heading as="h1">{metadata.title || title}</Heading>
              </header>
            )}
            {interfaceSet ? (
              <InterfaceSetProvider set={interfaceSet}>
                <InterfaceSwitch />
                {body}
              </InterfaceSetProvider>
            ) : (
              body
            )}
          </div>
        </DocProvider>
      </DocPathContext.Provider>
    </Boundary>
  );
}
