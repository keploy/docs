import React, {
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import {useHistory, useLocation} from "@docusaurus/router";
import {useColorMode} from "@docusaurus/theme-common";
import {
  LuArrowLeft,
  LuArrowRight,
  LuArrowUpRight,
  LuChevronRight,
  LuX,
} from "react-icons/lu";
import MapEngine from "./engine";
import DocContent, {loadDoc} from "./DocContent";
import styles from "./styles.module.css";

const PRODUCT_CLASS = [styles.p0, styles.p1, styles.p2];
const KIND_PARAM = {p: "product", c: "section", d: "page", s: "soon"};
const PARAM_KIND = {product: "p", section: "c", page: "d", soon: "s"};

function toParam(id) {
  const [prefix, rest] = [id.slice(0, 1), id.slice(2)];
  return `${KIND_PARAM[prefix]}/${rest}`;
}

function fromParam(value) {
  if (!value) return null;
  const slash = value.indexOf("/");
  const kind = PARAM_KIND[value.slice(0, slash)];
  return kind ? `${kind}:${value.slice(slash + 1)}` : null;
}

function buildModel(graph) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const byPermalink = new Map();
  graph.nodes.forEach((n) => {
    if (n.kind === "doc" && n.permalink) byPermalink.set(n.permalink, n.id);
  });
  const links = new Map();
  graph.edges.forEach(([a, b, kind]) => {
    if (kind !== "link") return;
    if (!links.has(a)) links.set(a, new Set());
    if (!links.has(b)) links.set(b, new Set());
    links.get(a).add(b);
    links.get(b).add(a);
  });
  // Reading order inside each product, the same as its sidebar.
  const order = graph.products.map((p) => {
    const out = [];
    const walk = (id) => {
      const n = byId.get(id);
      if (!n) return;
      if (n.kind === "doc" && !out.includes(id)) out.push(id);
      (n.children || []).forEach(walk);
    };
    walk(p.id);
    return out;
  });
  const descendants = (id) => {
    let pages = 0;
    let sections = 0;
    const seen = new Set();
    const walk = (cid) => {
      const n = byId.get(cid);
      if (!n || seen.has(cid)) return;
      seen.add(cid);
      if (n.kind === "doc") pages += 1;
      if (n.kind === "cat") sections += 1;
      (n.children || []).forEach(walk);
    };
    (byId.get(id)?.children || []).forEach(walk);
    return {pages, sections};
  };
  // A page's linked pages, by product then title. String#localeCompare builds
  // its collation rules on every call, which made sorting a well-linked page
  // cost several milliseconds of the click; one Collator, and one sort per
  // page, keeps that out of the way.
  const collator = new Intl.Collator();
  const linkedCache = new Map();
  const linkedOf = (id) => {
    if (!linkedCache.has(id)) {
      linkedCache.set(
        id,
        [...(links.get(id) || [])]
          .map((lid) => byId.get(lid))
          .filter(Boolean)
          .sort(
            (a, b) =>
              a.product - b.product || collator.compare(a.label, b.label)
          )
      );
    }
    return linkedCache.get(id);
  };
  return {byId, byPermalink, links, order, descendants, linkedOf};
}

function ancestorsOf(model, node) {
  const out = [];
  let p = node && node.parent ? model.byId.get(node.parent) : null;
  while (p) {
    out.unshift(p);
    p = p.parent ? model.byId.get(p.parent) : null;
  }
  return out;
}

function Dot({product}) {
  return (
    <span
      className={clsx(styles.dot, PRODUCT_CLASS[product])}
      aria-hidden="true"
    />
  );
}

function NodeList({
  items,
  model,
  onSelect,
  onHover,
  hoveredId,
  numbered,
  graph,
  context,
}) {
  return (
    <ul className={styles.list}>
      {items.map((n, i) => {
        let meta;
        if (n.kind === "cat") {
          const {pages} = model.descendants(n.id);
          meta = `${pages} ${pages === 1 ? "page" : "pages"}`;
        } else if (n.kind === "soon") {
          meta = "Soon";
        } else if (numbered) {
          meta = String(i + 1);
        } else if (context && graph) {
          // Where the page sits: "Traffic Replay / Guides".
          const parent = n.parent ? model.byId.get(n.parent) : null;
          const product = graph.products[n.product]?.label;
          meta =
            parent && parent.kind === "cat" && product
              ? `${product} / ${parent.label}`
              : product;
        }
        return (
          <li key={n.id}>
            <button
              type="button"
              className={clsx(
                styles.listItem,
                hoveredId === n.id && styles.listItemHot,
                n.kind === "soon" && styles.listItemSoon
              )}
              onClick={() => onSelect(n.id)}
              onMouseEnter={() => onHover(n.id)}
              onMouseLeave={() => onHover(null)}
              onFocus={() => onHover(n.id)}
              onBlur={() => onHover(null)}
            >
              <Dot product={n.product} />
              <span
                className={clsx(
                  styles.listLabel,
                  n.kind === "cat" && styles.listLabelSection
                )}
              >
                {n.label}
              </span>
              {meta && <span className={styles.listMeta}>{meta}</span>}
              <LuChevronRight className={styles.chev} aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Intro({graph, model, onSelect, onHover, hoveredId}) {
  return (
    <div className={styles.intro}>
      <p className={styles.eyebrow}>The Keploy docs, as one graph</p>
      <h1 className={styles.title}>Every Keploy doc on one map</h1>
      <p className={styles.lede}>
        Three products, every guide and reference page, and how they connect.
        Each dot is a page, each larger dot a section, and the brightest ones
        are the products.
      </p>
      <p className={styles.note}>
        Solid lines follow the sidebar. Dotted lines are the links pages make to
        each other. Click a dot, or pick a product below.
      </p>
      <div className={styles.cards}>
        {graph.products.map((p) => {
          const hub = model.byId.get(p.id);
          if (!hub) return null;
          const {pages, sections} = model.descendants(p.id);
          return (
            <button
              key={p.id}
              type="button"
              className={clsx(
                styles.card,
                PRODUCT_CLASS[hub.product],
                hoveredId === p.id && styles.cardHot
              )}
              onClick={() => onSelect(p.id)}
              onMouseEnter={() => onHover(p.id)}
              onMouseLeave={() => onHover(null)}
              onFocus={() => onHover(p.id)}
              onBlur={() => onHover(null)}
            >
              <span className={styles.cardTop}>
                <span className={styles.cardTitle}>{p.label}</span>
                <span className={styles.cardCount}>
                  {pages} pages · {sections} sections
                </span>
              </span>
              <span className={styles.cardText}>{hub.description}</span>
            </button>
          );
        })}
      </div>
      <dl className={styles.key}>
        <div>
          <dt>
            <span className={clsx(styles.keyDot, styles.keyHub)} />
          </dt>
          <dd>Product</dd>
        </div>
        <div>
          <dt>
            <span className={clsx(styles.keyDot, styles.keySection)} />
          </dt>
          <dd>Section</dd>
        </div>
        <div>
          <dt>
            <span className={clsx(styles.keyDot, styles.keyPage)} />
          </dt>
          <dd>Page</dd>
        </div>
        <div>
          <dt>
            <span className={clsx(styles.keyDot, styles.keySoon)} />
          </dt>
          <dd>Coming soon</dd>
        </div>
      </dl>
    </div>
  );
}

function Branch({node, model, onSelect, onHover, hoveredId}) {
  const children = (node.children || [])
    .map((id) => model.byId.get(id))
    .filter(Boolean);
  const {pages, sections} = model.descendants(node.id);
  const overviewId =
    node.kind === "hub" && node.permalink
      ? model.byPermalink.get(node.permalink)
      : null;
  const onlyPages = children.every((c) => c.kind !== "cat");
  return (
    <div>
      <h1 className={styles.title}>{node.title}</h1>
      {node.description ? (
        <p className={styles.lede}>{node.description}</p>
      ) : (
        <p className={styles.lede}>
          {pages} {pages === 1 ? "page" : "pages"}
          {sections ? ` in ${sections + 1} sections` : ""}, in the order the
          sidebar lists them.
        </p>
      )}
      {node.kind === "hub" && (
        <div className={styles.actions}>
          {overviewId && (
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => onSelect(overviewId)}
            >
              Read the overview
              <LuArrowRight aria-hidden="true" />
            </button>
          )}
          {node.permalink && (
            <Link className={styles.ghostBtn} to={node.permalink}>
              Open in the docs
              <LuArrowUpRight aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
      <div className={styles.sectionHead}>
        <span>Inside</span>
        <span>{children.length}</span>
      </div>
      <NodeList
        items={children}
        model={model}
        onSelect={onSelect}
        onHover={onHover}
        hoveredId={hoveredId}
        numbered={onlyPages}
      />
    </div>
  );
}

function Page({node, model, onSelect, onHover, hoveredId, graph}) {
  const product = graph.products[node.product];
  const order = model.order[node.product];
  const index = order.indexOf(node.id);
  const prev = index > 0 ? model.byId.get(order[index - 1]) : null;
  const next =
    index >= 0 && index < order.length - 1
      ? model.byId.get(order[index + 1])
      : null;
  const linked = model.linkedOf(node.id);
  const also = (node.also || []).map((i) => graph.products[i]).filter(Boolean);

  return (
    <div>
      <div className={styles.pageMeta}>
        <span className={styles.chip}>
          <Dot product={node.product} />
          {product.label}
        </span>
        {also.map((p) => (
          <span key={p.id} className={styles.chip}>
            Also in {p.label}
          </span>
        ))}
        <Link className={styles.chipLink} to={node.permalink}>
          Open the full page
          <LuArrowUpRight aria-hidden="true" />
        </Link>
      </div>
      <DocContent permalink={node.permalink} title={node.title} />
      {linked.length > 0 && (
        <>
          <div className={styles.sectionHead}>
            <span>Linked pages</span>
            <span>{linked.length}</span>
          </div>
          <NodeList
            items={linked}
            model={model}
            onSelect={onSelect}
            onHover={onHover}
            hoveredId={hoveredId}
            graph={graph}
            context
          />
        </>
      )}
      <nav className={styles.pager} aria-label="Pages in this product">
        {prev ? (
          <button
            type="button"
            className={styles.pagerBtn}
            onClick={() => onSelect(prev.id)}
          >
            <span className={styles.pagerLabel}>
              <LuArrowLeft aria-hidden="true" /> Previous
            </span>
            <span className={styles.pagerTitle}>{prev.label}</span>
          </button>
        ) : (
          <span />
        )}
        {next && (
          <button
            type="button"
            className={clsx(styles.pagerBtn, styles.pagerNext)}
            onClick={() => onSelect(next.id)}
          >
            <span className={styles.pagerLabel}>
              Next <LuArrowRight aria-hidden="true" />
            </span>
            <span className={styles.pagerTitle}>{next.label}</span>
          </button>
        )}
      </nav>
    </div>
  );
}

function Soon({node, model, onSelect}) {
  const parent = node.parent ? model.byId.get(node.parent) : null;
  return (
    <div>
      <h1 className={styles.title}>{node.title}</h1>
      <p className={styles.lede}>
        This quickstart is on its way. Until then, the other quickstarts in this
        section show the same steps.
      </p>
      {parent && (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => onSelect(parent.id)}
          >
            See {parent.label}
            <LuArrowRight aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function DocsMap({graph}) {
  const model = useMemo(() => buildModel(graph), [graph]);
  const location = useLocation();
  const history = useHistory();
  const {colorMode} = useColorMode();
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const panelRef = useRef(null);
  const panelBodyRef = useRef(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [hint, setHint] = useState(true);
  // On narrow screens the panel is a bottom sheet: open, or folded to a strip.
  const [sheet, setSheet] = useState("open");

  const selectedId = useMemo(() => {
    const id = fromParam(new URLSearchParams(location.search).get("node"));
    return id && model.byId.has(id) ? id : null;
  }, [location.search, model]);
  const selected = selectedId ? model.byId.get(selectedId) : null;

  const select = useCallback(
    (id) => {
      const search = id ? `?node=${encodeURI(toParam(id))}` : "";
      if (search === location.search) {
        // Already there: re-centre the camera on it.
        engineRef.current?.select(id);
        return;
      }
      // The camera moves at once; the new panel renders as a transition, in
      // slices instead of in one block inside the click, so the map keeps
      // animating meanwhile.
      engineRef.current?.select(id);
      startTransition(() => {
        history.push({pathname: location.pathname, search});
      });
    },
    [history, location.pathname, location.search]
  );
  const selectRef = useRef(select);
  selectRef.current = select;
  const selectedIdRef = useRef(selectedId);
  const firstSelect = useRef(true);

  const hoverFromPanel = useCallback(
    (id) => {
      setHoveredId(id);
      engineRef.current?.setExternalHover(id);
      const n = id && model.byId.get(id);
      if (n && n.kind === "doc") loadDoc(n.permalink).catch(() => {});
    },
    [model]
  );

  // The engine lives as long as the page.
  useEffect(() => {
    const engine = new MapEngine(canvasRef.current, graph, {
      theme: document.documentElement.dataset.theme,
      onSelect: (id) => selectRef.current(id),
      onHover: (id) => {
        setHoveredId(id);
        const n = id && model.byId.get(id);
        if (n && n.kind === "doc") loadDoc(n.permalink).catch(() => {});
      },
    });
    engineRef.current = engine;
    engine.select(selectedIdRef.current, false);
    const stage = canvasRef.current.parentElement;
    const hide = () => setHint(false);
    stage.addEventListener("mapinteract", hide);
    return () => {
      stage.removeEventListener("mapinteract", hide);
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
    setSheet("open");
    if (firstSelect.current) {
      firstSelect.current = false;
      return;
    }
    // A click already moved the camera (see select); back and forward, and
    // edited URLs, have not.
    const engine = engineRef.current;
    if (engine && (engine.focus ? engine.focus.id : null) !== selectedId)
      engine.select(selectedId);
  }, [selectedId]);

  useEffect(() => {
    engineRef.current?.setTheme(colorMode);
  }, [colorMode]);

  // As a bottom sheet the panel covers part of the map: tell the engine, so
  // what is selected is centred in the part still showing.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || typeof ResizeObserver === "undefined") return undefined;
    const apply = () => {
      const asSheet = window.getComputedStyle(panel).position === "absolute";
      engineRef.current?.setInsets(
        asSheet ? panel.getBoundingClientRect().height : 0
      );
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(panel);
    return () => ro.disconnect();
  }, [graph]);

  // A new node starts the panel at the top.
  useLayoutEffect(() => {
    if (panelRef.current) panelRef.current.scrollTop = 0;
  }, [selectedId]);

  // The panel body is keyed by the selection, so choosing something from the
  // panel unmounts the control that had focus. Hand focus to the new panel's
  // heading, so a keyboard or screen-reader user carries on from there.
  // Focus that is somewhere else (the canvas, say) is left alone.
  const firstFocus = useRef(true);
  useLayoutEffect(() => {
    if (firstFocus.current) {
      firstFocus.current = false;
      return;
    }
    const panel = panelRef.current;
    const body = panelBodyRef.current;
    if (!panel || !body) return;
    const active = document.activeElement;
    if (active && active !== document.body && !panel.contains(active)) return;
    const target = body.querySelector("h1") || body;
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({preventScroll: true});
  }, [selectedId]);

  // Escape walks back up: page -> section -> product -> the whole map.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape" || !selectedId) return;
      const tag = (e.target && e.target.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      const n = model.byId.get(selectedId);
      select(n && n.parent ? n.parent : null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, model, select]);

  // Links inside a page that point at another page on the map move the map
  // there instead of leaving it. Modified clicks still open the real page.
  // This runs in the capture phase: the page's own links are
  // @docusaurus/Link, which would otherwise navigate before a bubbling
  // handler got the click. Links marked data-map-skip always open the page.
  const onPanelClick = (e) => {
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    )
      return;
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("data-map-skip")) return;
    let url;
    try {
      url = new URL(a.href, window.location.href);
    } catch (err) {
      return;
    }
    if (url.origin !== window.location.origin) return;
    const path = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
    const id = model.byPermalink.get(path);
    if (!id || (url.hash && path === location.pathname)) return;
    e.preventDefault();
    select(id);
  };

  const crumbs = selected ? ancestorsOf(model, selected) : [];
  const mode = !selected
    ? "intro"
    : selected.kind === "doc"
    ? "page"
    : "branch";
  const panelProps = {
    model,
    onSelect: select,
    onHover: hoverFromPanel,
    hoveredId,
    graph,
  };

  return (
    <div className={styles.shell} data-mode={mode} data-sheet={sheet}>
      <aside
        className={styles.panel}
        ref={panelRef}
        onClickCapture={onPanelClick}
        aria-label="Map details"
      >
        <button
          type="button"
          className={styles.handle}
          onClick={() => setSheet(sheet === "open" ? "peek" : "open")}
          aria-expanded={sheet === "open"}
          aria-label={
            sheet === "open" ? "Fold the details away" : "Show the details"
          }
        >
          <span aria-hidden="true" />
        </button>
        {selected && (
          <div className={styles.panelBar}>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => select(selected.parent || null)}
              aria-label={
                selected.parent
                  ? `Back to ${model.byId.get(selected.parent)?.label}`
                  : "Back to the whole map"
              }
              title="Back (Esc)"
            >
              <LuArrowLeft aria-hidden="true" />
            </button>
            <nav className={styles.crumbs} aria-label="Where this sits">
              {crumbs.length === 0 ? (
                <span>{selected.kind === "hub" ? "Product" : ""}</span>
              ) : (
                crumbs.map((c, i) => (
                  <React.Fragment key={c.id}>
                    {i > 0 && <span className={styles.crumbSep}>/</span>}
                    <button type="button" onClick={() => select(c.id)}>
                      {c.label}
                    </button>
                  </React.Fragment>
                ))
              )}
            </nav>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => select(null)}
              aria-label="Close and show the whole map"
              title="Whole map"
            >
              <LuX aria-hidden="true" />
            </button>
          </div>
        )}
        <div
          key={selectedId || "intro"}
          ref={panelBodyRef}
          className={styles.panelBody}
          tabIndex={-1}
        >
          {!selected && <Intro {...panelProps} />}
          {selected && (selected.kind === "hub" || selected.kind === "cat") && (
            <Branch node={selected} {...panelProps} />
          )}
          {selected && selected.kind === "doc" && (
            <Page node={selected} {...panelProps} />
          )}
          {selected && selected.kind === "soon" && (
            <Soon node={selected} {...panelProps} />
          )}
        </div>
      </aside>

      <section className={styles.stage} aria-label="Docs map">
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          tabIndex={0}
          role="img"
          aria-label="A map of the Keploy docs. Drag to move, scroll or press plus and minus to zoom. The panel lists the same pages."
        />
        <p
          className={clsx(styles.hint, !hint && styles.hintGone)}
          aria-hidden="true"
        >
          Drag to move · Scroll to zoom · Click a dot to open it
        </p>
      </section>
    </div>
  );
}
