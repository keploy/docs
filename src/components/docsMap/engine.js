/*
 * The docs map's canvas: layout, camera, input and drawing.
 *
 * Plain canvas 2D, no dependencies. The layout is a small force simulation
 * run once up front (seeded, so the map looks the same on every visit), then
 * the nodes drift a little around their places. The camera flies between
 * views on the van Wijk and Nuij zoom path, the same smooth "zoom out, move,
 * zoom in" d3-zoom uses. React owns the selection (it lives in the URL); the
 * engine is told what is selected and reports clicks back through onSelect.
 */

const TAU = Math.PI * 2;
const MIN_K = 0.18;
const MAX_K = 4;

// Product colours: orange (Traffic Replay), amber (Universal Mocker) and
// red-orange (UI Testing), all from the Keploy orange-to-red range. `light`
// is the sphere's lit side, `deep` its shadow side.
const PALETTES = {
  dark: {
    products: [
      {base: "#ff914d", light: "#ffe0c7", deep: "#b4410c"},
      {base: "#fbbf24", light: "#fff3c4", deep: "#a65a06"},
      {base: "#fb6a4a", light: "#ffd0c4", deep: "#a3201b"},
    ],
    edgeEnd: "#f87171",
    text: "#f4f4f5",
    text2: "#d4d4d8",
    text3: "#a1a1aa",
    bg: "#18181b",
    ring: "rgba(244,244,245,0.6)",
    dust: [255, 196, 160],
    nodeDim: 0.16,
    edgeBase: 0.2,
    linkBase: 0.07,
  },
  light: {
    products: [
      {base: "#f97316", light: "#ffe6d2", deep: "#c2410c"},
      {base: "#f59e0b", light: "#fff1c7", deep: "#a16207"},
      {base: "#ef4444", light: "#ffd5cc", deep: "#b91c1c"},
    ],
    edgeEnd: "#dc2626",
    text: "#18181b",
    text2: "#3f3f46",
    text3: "#71717a",
    bg: "#ffffff",
    ring: "rgba(24,24,27,0.5)",
    dust: [234, 88, 12],
    nodeDim: 0.2,
    edgeBase: 0.28,
    linkBase: 0.08,
  },
};

const rgbCache = new Map();
function rgb(hex) {
  let v = rgbCache.get(hex);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, v);
  }
  return v;
}
function rgba(hex, a) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`;
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function seeded(seed) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t) => {
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

// van Wijk and Nuij, "Smooth and efficient zooming and panning". Views are
// [centre x, centre y, width in world units].
function interpolateZoom(p0, p1) {
  const rho = Math.SQRT2;
  const rho2 = 2;
  const rho4 = 4;
  const [ux0, uy0, w0] = p0;
  const [ux1, uy1, w1] = p1;
  const dx = ux1 - ux0;
  const dy = uy1 - uy0;
  const d2 = dx * dx + dy * dy;
  let i;
  let S;
  if (d2 < 1e-12) {
    S = Math.log(w1 / w0) / rho;
    i = (t) => [ux0 + t * dx, uy0 + t * dy, w0 * Math.exp(rho * t * S)];
  } else {
    const d1 = Math.sqrt(d2);
    const b0 = (w1 * w1 - w0 * w0 + rho4 * d2) / (2 * w0 * rho2 * d1);
    const b1 = (w1 * w1 - w0 * w0 - rho4 * d2) / (2 * w1 * rho2 * d1);
    const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0);
    const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
    S = (r1 - r0) / rho;
    i = (t) => {
      const s = t * S;
      const coshr0 = Math.cosh(r0);
      const u =
        (w0 / (rho2 * d1)) * (coshr0 * Math.tanh(rho * s + r0) - Math.sinh(r0));
      return [
        ux0 + u * dx,
        uy0 + u * dy,
        (w0 * coshr0) / Math.cosh(rho * s + r0),
      ];
    };
  }
  i.duration = (Math.abs(S) * 1000 * rho) / Math.SQRT2;
  return i;
}

const RADIUS = {hub: 15, cat: 6, doc: 3.4, soon: 3};
const CHARGE = {hub: -900, cat: -220, doc: -70, soon: -60};

export default class MapEngine {
  constructor(canvas, graph, {onSelect, onHover, theme}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onSelect = onSelect;
    this.onHover = onHover;
    this.reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.pal = PALETTES[theme === "light" ? "light" : "dark"];
    this.W = 1;
    this.H = 1;
    this.dpr = 1;
    this.cam = {x: 0, y: 0, k: 0.6};
    this.tween = null;
    this.zoomGoal = null;
    this.inertia = null;
    this.focus = null;
    this.focusSet = new Set();
    this.focusFit = [];
    this.focusAmt = 0;
    this.hover = null;
    this.externalHover = null;
    this.pointers = new Map();
    this.drag = null;
    this.labelHits = [];
    this.widthCache = new Map();
    this.interacted = false;
    this.start = performance.now();
    this.last = this.start;
    this.ringStart = this.start;
    this.alpha = 0;

    this.build(graph);
    this.layout();
    this.makeDust();
    this.bind();
    this.resize();
    this.fit(this.nodes, false, 60);
    // Start a little further out, so the first frames zoom in on the map.
    if (!this.reduced) {
      const goal = {...this.cam};
      this.cam.k = goal.k * 0.55;
      this.tween = this.makeTween(goal, 1700);
    }
    this.frame = this.frame.bind(this);
    this.raf = requestAnimationFrame(this.frame);
  }

  // ---------------------------------------------------------------- model

  build(graph) {
    this.byId = new Map();
    this.nodes = graph.nodes.map((n) => {
      const r = seeded(hash(n.id));
      const node = {
        ...n,
        r: RADIUS[n.kind] || 3,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        rx: 0,
        ry: 0,
        sx: 0,
        sy: 0,
        sr: 0,
        rand: r,
        phase: r() * TAU,
        speed: 0.6 + r() * 0.8,
        hoverT: 0,
        dimT: 0,
        litT: 0,
        appear: 0,
        delay: 0,
        edges: [],
        degree: 0,
        desc: 0,
      };
      this.byId.set(n.id, node);
      return node;
    });
    this.edges = graph.edges
      .map(([a, b, kind]) => {
        const na = this.byId.get(a);
        const nb = this.byId.get(b);
        if (!na || !nb) return null;
        const tree = kind === "tree";
        // A tree edge is "primary" when it is the child's own parent edge;
        // the other edges of a page shown in several sidebars are secondary.
        const primary = tree && nb.parent === na.id;
        const e = {
          a: na,
          b: nb,
          kind,
          primary,
          seed: (hash(a + b) % 1000) / 1000,
          hlT: 0,
        };
        na.edges.push(e);
        nb.edges.push(e);
        na.degree += 1;
        nb.degree += 1;
        return e;
      })
      .filter(Boolean);
    // Section sizes grow with the number of pages under them.
    const countDesc = (node) => {
      let total = 0;
      (node.children || []).forEach((cid) => {
        const c = this.byId.get(cid);
        if (c && c.parent === node.id) total += 1 + countDesc(c);
      });
      node.desc = total;
      return total;
    };
    this.nodes.filter((n) => n.kind === "hub").forEach(countDesc);
    this.nodes.forEach((n) => {
      if (n.kind === "cat") n.r = 4.8 + Math.min(4.5, Math.sqrt(n.desc) * 0.95);
    });
    // Draw order: small first, hubs last.
    const rank = {doc: 0, soon: 0, cat: 1, hub: 2};
    this.drawOrder = [...this.nodes].sort(
      (p, q) => rank[p.kind] - rank[q.kind]
    );
  }

  layout() {
    const hubs = this.nodes.filter((n) => n.kind === "hub");
    const R = 330;
    this.anchors = hubs.map((h, i) => {
      const angle = -Math.PI / 2 + (i * TAU) / hubs.length;
      return {x: Math.cos(angle) * R, y: Math.sin(angle) * R};
    });
    // Seed: each node near its parent, pushed outward from the map centre.
    const place = (node, px, py, spread) => {
      const r = node.rand;
      const out = Math.atan2(py, px);
      const angle = out + (r() - 0.5) * 2.4;
      const dist = spread * (0.6 + r() * 0.6);
      node.x = px + Math.cos(angle) * dist;
      node.y = py + Math.sin(angle) * dist;
      (node.children || []).forEach((cid) => {
        const c = this.byId.get(cid);
        if (c && c.parent === node.id) place(c, node.x, node.y, spread * 0.7);
      });
    };
    hubs.forEach((h) => {
      h.x = this.anchors[h.product].x;
      h.y = this.anchors[h.product].y;
      (h.children || []).forEach((cid) => {
        const c = this.byId.get(cid);
        if (c) place(c, h.x, h.y, 110);
      });
    });
    this.alpha = 1;
    for (let i = 0; i < 320; i++) this.tick();
    this.alpha = 0;
    this.nodes.forEach((n) => {
      n.vx = 0;
      n.vy = 0;
    });
    // Intro: each node grows out of its parent, a level at a time.
    this.nodes.forEach((n) => {
      n.delay =
        (n.kind === "hub" ? 0 : 160 + (n.depth - 1) * 220) + n.rand() * 260;
    });
  }

  tick() {
    const {nodes, edges} = this;
    const alpha = this.alpha;
    const n = nodes.length;
    // Many-body repulsion (plain O(n^2): a few hundred nodes).
    for (let i = 0; i < n; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < n; j++) {
        const b = nodes[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d2 = dx * dx + dy * dy;
        if (d2 > 260000) continue;
        if (d2 < 1) {
          dx = (a.rand() - 0.5) * 2;
          dy = (a.rand() - 0.5) * 2;
          d2 = dx * dx + dy * dy + 1;
        }
        const ca = CHARGE[a.kind];
        const cb = CHARGE[b.kind];
        const fb = (ca * alpha) / d2;
        const fa = (cb * alpha) / d2;
        b.vx -= dx * fb;
        b.vy -= dy * fb;
        a.vx += dx * fa;
        a.vy += dy * fa;
        // Keep nodes from overlapping.
        const min = a.r + b.r + 6;
        if (d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = ((min - d) / d) * 0.5;
          a.x -= dx * push * 0.5;
          a.y -= dy * push * 0.5;
          b.x += dx * push * 0.5;
          b.y += dy * push * 0.5;
        }
      }
    }
    // Springs.
    edges.forEach((e) => {
      const {a, b} = e;
      let dist;
      let strength;
      if (e.kind === "link") {
        dist = 200;
        strength = 0.012;
      } else if (!e.primary) {
        dist = 150;
        strength = 0.06;
      } else if (a.kind === "hub") {
        dist = b.kind === "cat" ? 95 + Math.sqrt(b.desc) * 6 : 70;
        strength = 0.7;
      } else if (b.kind === "cat") {
        dist = 55 + Math.sqrt(b.desc) * 5;
        strength = 0.7;
      } else {
        dist = 30 + b.rand() * 16;
        strength = 0.8;
      }
      const dx = b.x + b.vx - a.x - a.vx;
      const dy = b.y + b.vy - a.y - a.vy;
      const l = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = ((l - dist) / l) * alpha * strength;
      const bias = a.degree / (a.degree + b.degree);
      b.vx -= dx * f * bias;
      b.vy -= dy * f * bias;
      a.vx += dx * f * (1 - bias);
      a.vy += dy * f * (1 - bias);
    });
    // Each product keeps to its own part of the map; shared pages sit
    // between them.
    nodes.forEach((node) => {
      let ax;
      let ay;
      if (node.also && node.also.length) {
        ax = 0;
        ay = 0;
      } else {
        ax = this.anchors[node.product].x;
        ay = this.anchors[node.product].y;
      }
      const s = node.kind === "hub" ? 0.12 : 0.018;
      node.vx += (ax - node.x) * s * alpha;
      node.vy += (ay - node.y) * s * alpha;
    });
    nodes.forEach((node) => {
      if (node.fx != null) {
        node.x = node.fx;
        node.y = node.fy;
        node.vx = 0;
        node.vy = 0;
        return;
      }
      node.vx *= 0.6;
      node.vy *= 0.6;
      node.x += node.vx;
      node.y += node.vy;
    });
  }

  // ---------------------------------------------------------------- camera

  toWorld(sx, sy) {
    return {
      x: (sx - this.W / 2) / this.cam.k + this.cam.x,
      y: (sy - this.H / 2) / this.cam.k + this.cam.y,
    };
  }

  viewFor(list, pad, minK, maxK) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    list.forEach((n) => {
      x0 = Math.min(x0, n.x - n.r);
      y0 = Math.min(y0, n.y - n.r);
      x1 = Math.max(x1, n.x + n.r);
      y1 = Math.max(y1, n.y + n.r);
    });
    if (!isFinite(x0)) return {...this.cam};
    // Labels run to the right of a node: leave room for them.
    const labelRoom = 110;
    const w = Math.max(40, x1 - x0 + labelRoom);
    const h = Math.max(40, y1 - y0);
    const k = clamp(
      Math.min((this.W - pad * 2) / w, (this.H - pad * 2 - 60) / h),
      minK,
      maxK
    );
    return {x: (x0 + x1 + labelRoom) / 2, y: (y0 + y1) / 2 + 20 / k, k};
  }

  fit(list, animate = true, pad = 70, minK = MIN_K, maxK = 2.2) {
    const goal = this.viewFor(list, pad, minK, maxK);
    if (!animate || this.reduced) {
      this.cam = goal;
      this.tween = null;
      return;
    }
    this.tween = this.makeTween(goal);
  }

  makeTween(goal, fixedDuration) {
    const from = [this.cam.x, this.cam.y, this.W / this.cam.k];
    const to = [goal.x, goal.y, this.W / goal.k];
    const interp = interpolateZoom(from, to);
    const duration = fixedDuration || clamp(interp.duration * 0.9, 650, 1500);
    return {interp, start: performance.now(), duration};
  }

  zoomBy(factor, sx = this.W / 2, sy = this.H / 2) {
    this.tween = null;
    this.inertia = null;
    const base = this.zoomGoal ? this.zoomGoal.k : this.cam.k;
    const k = clamp(base * factor, MIN_K, MAX_K);
    this.zoomGoal = {k, sx, sy};
    if (this.reduced) this.applyZoomGoal(1);
  }

  applyZoomGoal(t) {
    const g = this.zoomGoal;
    if (!g) return;
    const anchor = this.toWorld(g.sx, g.sy);
    const k =
      Math.abs(g.k - this.cam.k) < 0.0005 ? g.k : lerp(this.cam.k, g.k, t);
    this.cam.k = k;
    this.cam.x = anchor.x - (g.sx - this.W / 2) / k;
    this.cam.y = anchor.y - (g.sy - this.H / 2) / k;
    if (k === g.k) this.zoomGoal = null;
  }

  // ---------------------------------------------------------------- focus

  select(id, animate = true) {
    const node = id ? this.byId.get(id) : null;
    this.focus = node || null;
    this.focusSet = new Set();
    this.ringStart = performance.now();
    if (!node) {
      this.fit(this.nodes, animate, 60);
      return;
    }
    const set = this.focusSet;
    const addDesc = (n) => {
      set.add(n);
      (n.children || []).forEach((cid) => {
        const c = this.byId.get(cid);
        if (c && !set.has(c)) addDesc(c);
      });
    };
    const ancestors = [];
    let p = node.parent ? this.byId.get(node.parent) : null;
    while (p) {
      ancestors.push(p);
      p = p.parent ? this.byId.get(p.parent) : null;
    }
    let fitList;
    if (node.kind === "hub") {
      addDesc(node);
      fitList = [...set];
      this.fit(fitList, animate, 50, MIN_K, 1.1);
    } else if (node.kind === "cat") {
      addDesc(node);
      ancestors.forEach((a) => set.add(a));
      fitList = [...set].filter((n) => n !== ancestors[ancestors.length - 1]);
      this.fit(fitList, animate, 70, 0.4, 2.4);
    } else {
      set.add(node);
      ancestors.forEach((a) => set.add(a));
      node.edges.forEach((e) => {
        set.add(e.a);
        set.add(e.b);
      });
      const parent = node.parent ? this.byId.get(node.parent) : null;
      fitList = parent ? [node, parent] : [node];
      this.fit(fitList, animate, 90, 1.4, 2.6);
    }
  }

  setExternalHover(id) {
    this.externalHover = id ? this.byId.get(id) || null : null;
  }

  setTheme(theme) {
    this.pal = PALETTES[theme === "light" ? "light" : "dark"];
  }

  resetView() {
    this.fit(this.nodes, true, 60);
  }

  // ---------------------------------------------------------------- input

  bind() {
    const c = this.canvas;
    this.handlers = {
      pointerdown: (e) => this.pointerDown(e),
      pointermove: (e) => this.pointerMove(e),
      pointerup: (e) => this.pointerUp(e),
      pointercancel: (e) => this.pointerUp(e, true),
      pointerleave: () => {
        if (!this.pointers.size) this.setHover(null);
      },
      wheel: (e) => this.wheel(e),
      keydown: (e) => this.key(e),
      dblclick: (e) => {
        const {x, y} = this.local(e);
        if (!this.hit(x, y)) this.zoomBy(1.8, x, y);
      },
    };
    Object.entries(this.handlers).forEach(([name, fn]) =>
      c.addEventListener(
        name,
        fn,
        name === "wheel" ? {passive: false} : undefined
      )
    );
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(c.parentElement);
  }

  local(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {x: e.clientX - rect.left, y: e.clientY - rect.top};
  }

  hit(x, y) {
    for (let i = this.labelHits.length - 1; i >= 0; i--) {
      const l = this.labelHits[i];
      if (x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h)
        return l.node;
    }
    let best = null;
    let bestD = Infinity;
    for (let i = this.drawOrder.length - 1; i >= 0; i--) {
      const n = this.drawOrder[i];
      if (n.appear < 0.5) continue;
      const dx = n.sx - x;
      const dy = n.sy - y;
      const reach = Math.max(n.sr + 5, 10);
      const d = dx * dx + dy * dy;
      if (d < reach * reach && d < bestD) {
        best = n;
        bestD = d;
      }
    }
    return best;
  }

  setHover(node) {
    if (this.hover === node) return;
    this.hover = node;
    this.canvas.style.cursor = node
      ? "pointer"
      : this.drag
      ? "grabbing"
      : "grab";
    if (this.onHover) this.onHover(node ? node.id : null);
  }

  pointerDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse")
      return;
    this.canvas.setPointerCapture?.(e.pointerId);
    const p = this.local(e);
    this.pointers.set(e.pointerId, p);
    this.tween = null;
    this.zoomGoal = null;
    this.inertia = null;
    this.markInteracted();
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.drag = {
        type: "pinch",
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        k: this.cam.k,
        mid: {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2},
      };
      return;
    }
    const node = this.hit(p.x, p.y);
    this.drag = {
      type: node ? "node" : "pan",
      node,
      start: p,
      last: p,
      lastT: performance.now(),
      vx: 0,
      vy: 0,
      moved: false,
    };
    this.canvas.style.cursor = node ? "pointer" : "grabbing";
  }

  pointerMove(e) {
    const p = this.local(e);
    if (!this.pointers.has(e.pointerId)) {
      if (e.pointerType === "mouse") this.setHover(this.hit(p.x, p.y));
      return;
    }
    this.pointers.set(e.pointerId, p);
    const d = this.drag;
    if (!d) return;
    if (d.type === "pinch") {
      const [a, b] = [...this.pointers.values()];
      if (!b) return;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
      const anchor = this.toWorld(d.mid.x, d.mid.y);
      const k = clamp((d.k * dist) / (d.dist || 1), MIN_K, MAX_K);
      this.cam.k = k;
      this.cam.x = anchor.x - (mid.x - this.W / 2) / k;
      this.cam.y = anchor.y - (mid.y - this.H / 2) / k;
      d.mid = mid;
      return;
    }
    const dx = p.x - d.last.x;
    const dy = p.y - d.last.y;
    if (!d.moved && Math.hypot(p.x - d.start.x, p.y - d.start.y) > 4) {
      d.moved = true;
      if (d.type === "node") {
        this.canvas.style.cursor = "grabbing";
        d.node.fx = d.node.x;
        d.node.fy = d.node.y;
      }
    }
    if (!d.moved) return;
    const now = performance.now();
    const dt = Math.max(1, now - d.lastT);
    if (d.type === "pan") {
      this.cam.x -= dx / this.cam.k;
      this.cam.y -= dy / this.cam.k;
      d.vx = lerp(d.vx, dx / dt, 0.5);
      d.vy = lerp(d.vy, dy / dt, 0.5);
    } else {
      const w = this.toWorld(p.x, p.y);
      d.node.fx = w.x;
      d.node.fy = w.y;
      this.alpha = Math.max(this.alpha, 0.22);
    }
    d.last = p;
    d.lastT = now;
  }

  pointerUp(e, cancelled) {
    this.pointers.delete(e.pointerId);
    const d = this.drag;
    if (this.pointers.size === 1 && d && d.type === "pinch") {
      // One finger left after a pinch: carry on as a pan from there.
      const [p] = [...this.pointers.values()];
      this.drag = {
        type: "pan",
        start: p,
        last: p,
        lastT: performance.now(),
        vx: 0,
        vy: 0,
        moved: true,
      };
      return;
    }
    this.drag = null;
    if (!d) return;
    if (d.type === "node" && d.moved) {
      d.node.fx = null;
      d.node.fy = null;
      this.alpha = Math.max(this.alpha, 0.12);
    } else if (!d.moved && !cancelled && d.type !== "pinch") {
      if (d.node && this.onSelect) this.onSelect(d.node.id);
    } else if (d.type === "pan" && !this.reduced) {
      const speed = Math.hypot(d.vx, d.vy);
      if (speed > 0.08 && performance.now() - d.lastT < 80) {
        this.inertia = {vx: d.vx, vy: d.vy};
      }
    }
    const p = this.local(e);
    this.canvas.style.cursor = this.hit(p.x, p.y) ? "pointer" : "grab";
  }

  wheel(e) {
    e.preventDefault();
    this.markInteracted();
    const {x, y} = this.local(e);
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;
    else if (e.deltaMode === 2) dy *= this.H;
    // Pinch on a trackpad arrives as a wheel with ctrlKey: make it quicker.
    const factor = Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0022));
    this.zoomBy(factor, x, y);
  }

  key(e) {
    const step = 60 / this.cam.k;
    let used = true;
    if (e.key === "+" || e.key === "=") this.zoomBy(1.3);
    else if (e.key === "-" || e.key === "_") this.zoomBy(1 / 1.3);
    else if (e.key === "ArrowLeft") this.cam.x -= step;
    else if (e.key === "ArrowRight") this.cam.x += step;
    else if (e.key === "ArrowUp") this.cam.y -= step;
    else if (e.key === "ArrowDown") this.cam.y += step;
    else if (e.key === "0") this.resetView();
    else used = false;
    if (used) {
      this.tween = null;
      e.preventDefault();
      this.markInteracted();
    }
  }

  markInteracted() {
    if (this.interacted) return;
    this.interacted = true;
    this.canvas.dispatchEvent(new CustomEvent("mapinteract", {bubbles: true}));
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const W = Math.max(1, parent.clientWidth);
    const H = Math.max(1, parent.clientHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (W === this.W && H === this.H && dpr === this.dpr) return;
    this.W = W;
    this.H = H;
    this.dpr = dpr;
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.canvas.style.width = `${W}px`;
    this.canvas.style.height = `${H}px`;
  }

  makeDust() {
    const r = seeded(7);
    this.dust = Array.from({length: 110}, () => ({
      x: r(),
      y: r(),
      z: 0.15 + r() * 0.5,
      s: 0.5 + r() * 1.3,
      a: 0.25 + r() * 0.6,
      p: r() * TAU,
    }));
  }

  // ---------------------------------------------------------------- frame

  frame(now) {
    const dt = Math.min(64, now - this.last);
    this.last = now;
    const t = now - this.start;
    this.update(now, t, dt);
    this.draw(now, t);
    this.raf = requestAnimationFrame(this.frame);
  }

  update(now, t, dt) {
    // Camera.
    if (this.tween) {
      const {interp, start, duration} = this.tween;
      const p = clamp((now - start) / duration, 0, 1);
      const [x, y, w] = interp(easeInOutCubic(p));
      this.cam = {x, y, k: this.W / w};
      if (p >= 1) this.tween = null;
    }
    if (this.zoomGoal) this.applyZoomGoal(1 - Math.exp(-dt / 70));
    if (this.inertia) {
      this.cam.x -= (this.inertia.vx * dt) / this.cam.k;
      this.cam.y -= (this.inertia.vy * dt) / this.cam.k;
      const decay = Math.pow(0.9, dt / 16);
      this.inertia.vx *= decay;
      this.inertia.vy *= decay;
      if (Math.hypot(this.inertia.vx, this.inertia.vy) < 0.01)
        this.inertia = null;
    }
    // Physics after a node drag.
    if (this.alpha > 0.004) {
      this.tick();
      this.alpha *= 0.97;
    }
    // Per-node easing towards the current focus and hover.
    const ease = 1 - Math.exp(-dt / 140);
    const focusOn = this.focus ? 1 : 0;
    this.focusAmt = lerp(this.focusAmt, focusOn, ease);
    const hovered = this.hover || this.externalHover;
    this.nodes.forEach((n) => {
      n.appear = this.reduced ? 1 : clamp((t - n.delay) / 750, 0, 1);
      const inSet = this.focusSet.has(n);
      n.dimT = lerp(n.dimT, this.focus && !inSet ? 1 : 0, ease);
      n.litT = lerp(n.litT, inSet ? 1 : 0, ease);
      n.hoverT = lerp(n.hoverT, n === hovered ? 1 : 0, 1 - Math.exp(-dt / 90));
    });
    this.edges.forEach((e) => {
      const lit = this.edgeLit(e, hovered);
      e.hlT = lerp(e.hlT, lit, ease);
    });
  }

  edgeLit(e, hovered) {
    if (hovered && (e.a === hovered || e.b === hovered)) return 0.85;
    const f = this.focus;
    if (!f) return 0;
    if (!this.focusSet.has(e.a) || !this.focusSet.has(e.b)) return 0;
    if (e.kind === "link") return e.a === f || e.b === f ? 0.75 : 0;
    if (f.kind === "doc" || f.kind === "soon") {
      // A page: the path up to its product, and its own edges.
      return e.b.parent === e.a.id || e.a === f || e.b === f ? 1 : 0;
    }
    return e.primary ? 1 : 0;
  }

  draw(now, t) {
    const {ctx, pal, cam, W, H, dpr} = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Dust, with a little parallax against the camera.
    const [dr, dg, db] = pal.dust;
    this.dust.forEach((d) => {
      const px = (((d.x * W - cam.x * cam.k * d.z * 0.35) % W) + W) % W;
      const py = (((d.y * H - cam.y * cam.k * d.z * 0.35) % H) + H) % H;
      const tw = this.reduced
        ? 1
        : 0.6 + 0.4 * Math.sin(t * 0.0012 * (0.5 + d.z) + d.p);
      ctx.fillStyle = `rgba(${dr},${dg},${db},${d.a * 0.22 * tw})`;
      ctx.beginPath();
      ctx.arc(px, py, d.s, 0, TAU);
      ctx.fill();
    });

    // Screen positions, with a gentle drift.
    const kScale = Math.pow(cam.k, 0.72);
    this.nodes.forEach((n) => {
      const drift =
        this.reduced || n.fx != null
          ? 0
          : n.kind === "hub"
          ? 1.2
          : n.kind === "cat"
          ? 2
          : 3;
      n.rx = n.x + Math.sin(t * 0.00042 * n.speed + n.phase) * drift;
      n.ry = n.y + Math.cos(t * 0.00037 * n.speed + n.phase * 1.3) * drift;
      let x = n.rx;
      let y = n.ry;
      if (n.appear < 1) {
        const parent = n.parent ? this.byId.get(n.parent) : null;
        const ox = parent ? parent.rx : 0;
        const oy = parent ? parent.ry : 0;
        const p = easeOutCubic(n.appear);
        x = lerp(ox, x, p);
        y = lerp(oy, y, p);
      }
      n.sx = (x - cam.x) * cam.k + W / 2;
      n.sy = (y - cam.y) * cam.k + H / 2;
      n.sr =
        n.r *
        kScale *
        (n.appear < 1 ? Math.max(0, easeOutBack(n.appear)) : 1) *
        (1 + 0.35 * n.hoverT + 0.12 * (n === this.focus ? 1 : 0));
    });

    this.drawEdges(t);
    this.drawPulses(t);
    this.drawNodes(t);
    this.drawFocusRing(now);
    this.drawLabels();
  }

  drawEdges() {
    const {ctx, pal} = this;
    const dimAll = this.focusAmt;
    ctx.lineCap = "round";
    this.edges.forEach((e) => {
      const {a, b} = e;
      const appear = Math.min(a.appear, b.appear);
      if (appear <= 0) return;
      const base =
        e.kind === "link"
          ? pal.linkBase
          : e.primary
          ? pal.edgeBase
          : pal.edgeBase * 0.55;
      const alpha = base * (1 - 0.82 * dimAll) + e.hlT * 0.8;
      if (alpha < 0.012) return;
      const x1 = a.sx;
      const y1 = a.sy;
      const x2 = lerp(a.sx, b.sx, appear);
      const y2 = lerp(a.sy, b.sy, appear);
      if (
        (x1 < -50 && x2 < -50) ||
        (y1 < -50 && y2 < -50) ||
        (x1 > this.W + 50 && x2 > this.W + 50) ||
        (y1 > this.H + 50 && y2 > this.H + 50)
      ) {
        return;
      }
      const ca = pal.products[a.product].base;
      const cb = e.kind === "link" ? pal.edgeEnd : pal.products[b.product].base;
      const g = this.ctx.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, rgba(ca, alpha));
      g.addColorStop(
        1,
        rgba(
          e.hlT > 0.05 ? pal.edgeEnd : cb,
          alpha * (e.kind === "link" ? 1 : 0.7)
        )
      );
      ctx.strokeStyle = g;
      ctx.lineWidth = 0.7 + e.hlT * 0.7;
      if (e.kind === "link" && e.hlT < 0.05) ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      if (e.kind === "link" && e.hlT < 0.05) ctx.setLineDash([]);
    });
  }

  drawPulses(t) {
    if (this.reduced) return;
    const {ctx, pal} = this;
    this.edges.forEach((e) => {
      if (e.hlT < 0.4) return;
      // Travel away from the focused node (or from the parent).
      let from = e.a;
      let to = e.b;
      if (this.focus && e.b === this.focus) {
        from = e.b;
        to = e.a;
      }
      const p = (((t / 1700 + e.seed) % 1) + 1) % 1;
      const x = lerp(from.sx, to.sx, p);
      const y = lerp(from.sy, to.sy, p);
      const fade = Math.sin(Math.PI * p) * e.hlT;
      const c = pal.products[from.product].base;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 6);
      g.addColorStop(0, rgba(pal.products[from.product].light, 0.9 * fade));
      g.addColorStop(0.35, rgba(c, 0.5 * fade));
      g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, TAU);
      ctx.fill();
    });
  }

  drawNodes(t) {
    const {ctx, pal} = this;
    const order = this.focus
      ? [...this.drawOrder.filter((n) => n !== this.focus), this.focus]
      : this.drawOrder;
    order.forEach((n) => {
      if (n.appear <= 0) return;
      const {sx, sy, sr} = n;
      if (sx < -60 || sy < -60 || sx > this.W + 60 || sy > this.H + 60) return;
      const col = pal.products[n.product];
      const dim = 1 - (1 - pal.nodeDim) * n.dimT;
      const alpha = dim * Math.min(1, n.appear * 2);
      // Glow: hubs breathe; hovered and focused nodes light up.
      const breathe = this.reduced
        ? 0.5
        : 0.5 + 0.5 * Math.sin(t * 0.0016 + n.phase);
      const glow =
        (n.kind === "hub"
          ? 0.3 + 0.18 * breathe
          : n.kind === "cat"
          ? 0.12
          : 0) +
        n.hoverT * 0.4 +
        (n === this.focus ? 0.35 : n.litT * (n.kind === "doc" ? 0.12 : 0.1));
      if (glow > 0.02) {
        const gr = sr * (n.kind === "hub" ? 3.6 : 3);
        const g = ctx.createRadialGradient(sx, sy, sr * 0.6, sx, sy, gr);
        g.addColorStop(0, rgba(col.base, glow * alpha));
        g.addColorStop(1, rgba(col.base, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, gr, 0, TAU);
        ctx.fill();
      }
      if (n.kind === "soon") {
        ctx.setLineDash([2, 2]);
        ctx.strokeStyle = rgba(col.base, 0.75 * alpha);
        ctx.lineWidth = 1.2;
        ctx.fillStyle = rgba(pal.bg, alpha);
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(2.5, sr), 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        return;
      }
      // A lit sphere: light upper left, deep lower right.
      const r = Math.max(1.6, sr);
      const g = ctx.createRadialGradient(
        sx - r * 0.38,
        sy - r * 0.42,
        r * 0.08,
        sx,
        sy,
        r
      );
      g.addColorStop(0, rgba(col.light, alpha));
      g.addColorStop(0.5, rgba(col.base, alpha));
      g.addColorStop(1, rgba(col.deep, alpha));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, TAU);
      ctx.fill();
      if (r > 5) {
        ctx.fillStyle = `rgba(255,255,255,${0.55 * alpha})`;
        ctx.beginPath();
        ctx.arc(sx - r * 0.34, sy - r * 0.38, r * 0.18, 0, TAU);
        ctx.fill();
      }
      // Pages in more than one sidebar get a thin outer ring.
      if (n.also && n.also.length && r > 2) {
        ctx.strokeStyle = rgba(col.base, 0.45 * alpha);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(sx, sy, r + 2.5, 0, TAU);
        ctx.stroke();
      }
    });
  }

  drawFocusRing(now) {
    const f = this.focus;
    if (!f || f.appear < 1) return;
    const {ctx, pal} = this;
    const since = now - this.ringStart;
    const grow = this.reduced ? 1 : easeOutBack(clamp(since / 600, 0, 1));
    const ringR = (f.sr + 10) * grow;
    ctx.strokeStyle = pal.ring;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(f.sx, f.sy, Math.max(0, ringR), 0, TAU);
    ctx.stroke();
    if (this.reduced) return;
    // A ripple every couple of seconds.
    const cycle = ((since - 600) % 2600) / 2600;
    if (since > 600) {
      const rr = f.sr + 10 + cycle * 34;
      ctx.strokeStyle = rgba(pal.products[f.product].base, 0.45 * (1 - cycle));
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(f.sx, f.sy, rr, 0, TAU);
      ctx.stroke();
    }
  }

  labelFont(n) {
    if (n.kind === "hub")
      return {font: '600 15px "DM Sans", system-ui, sans-serif', size: 15};
    if (n.kind === "cat")
      return {font: '500 12.5px "DM Sans", system-ui, sans-serif', size: 12.5};
    return {
      font: "400 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
      size: 11,
    };
  }

  textWidth(n, font, text) {
    const key = `${font}|${text}`;
    let w = this.widthCache.get(key);
    if (w == null) {
      this.ctx.font = font;
      w = this.ctx.measureText(text).width;
      this.widthCache.set(key, w);
    }
    return w;
  }

  drawLabels() {
    const {ctx, pal, cam} = this;
    const k = cam.k;
    const f = this.focus;
    const hovered = this.hover || this.externalHover;
    const items = [];
    this.nodes.forEach((n) => {
      if (n.appear < 0.6) return;
      let v;
      let priority;
      if (n === hovered) {
        v = 1;
        priority = 6;
      } else if (n === f) {
        v = 1;
        priority = 5;
      } else if (n.kind === "hub") {
        v = 1;
        priority = 4;
      } else if (n.litT > 0.05) {
        // Inside the focus: sections always, pages when close enough or
        // when they are the focused node's own children.
        const direct =
          f &&
          (n.parent === f.id ||
            f.parent === n.id ||
            (f.kind === "doc" && n.edges.some((e) => e.a === f || e.b === f)));
        v = n.kind === "cat" ? 1 : direct ? 1 : smooth(0.75, 1.1, k);
        v *= n.litT;
        priority = n.kind === "cat" ? 3 : direct ? 2.5 : 2;
      } else {
        v = n.kind === "cat" ? smooth(0.5, 0.75, k) : smooth(1.35, 1.8, k);
        priority = n.kind === "cat" ? 1 : 0;
      }
      const alpha = v * (1 - 0.85 * n.dimT) * smooth(0.6, 1, n.appear);
      if (alpha < 0.04) return;
      items.push({n, alpha, priority});
    });
    items.sort((p, q) => q.priority - p.priority);
    const placed = [];
    this.labelHits = [];
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    items.forEach(({n, alpha, priority}) => {
      const {font, size} = this.labelFont(n);
      const text = n.kind === "soon" ? `${n.label} · soon` : n.label;
      const w = this.textWidth(n, font, text);
      const x = n.sx + Math.max(n.sr, 2) + 6;
      const y = n.sy;
      const box = {x: x - 2, y: y - size * 0.7, w: w + 4, h: size * 1.4};
      if (
        box.x > this.W ||
        box.x + box.w < 0 ||
        box.y > this.H ||
        box.y + box.h < 0
      )
        return;
      if (priority < 5) {
        for (let i = 0; i < placed.length; i++) {
          const o = placed[i];
          if (
            box.x < o.x + o.w &&
            box.x + box.w > o.x &&
            box.y < o.y + o.h &&
            box.y + box.h > o.y
          )
            return;
        }
      }
      placed.push(box);
      this.labelHits.push({node: n, ...box});
      ctx.font = font;
      const color =
        n.kind === "hub" || n === f || n === hovered
          ? pal.text
          : n.kind === "cat"
          ? pal.text2
          : n.litT > 0.5
          ? pal.text2
          : pal.text3;
      ctx.strokeStyle = rgba(pal.bg, 0.85 * alpha);
      ctx.lineWidth = 3.5;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = rgba(color, alpha);
      ctx.fillText(text, x, y);
    });
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    Object.entries(this.handlers).forEach(([name, fn]) =>
      this.canvas.removeEventListener(name, fn)
    );
    this.resizeObserver.disconnect();
  }
}
