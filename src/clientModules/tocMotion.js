import ExecutionEnvironment from "@docusaurus/ExecutionEnvironment";
import {syncToc} from "@site/src/components/docs/tocSync";

/*
 * Smooth motion for "On this page" (styles: "On this page" in
 * src/css/docs-components.css):
 *
 * - one marker slides along the rail to the active heading, instead of each
 *   link switching its own border on and off;
 * - a long list scrolls itself to keep the active heading in view;
 * - a click scrolls the page to the heading instead of jumping to it;
 * - every list, the phone layout's collapsible one included, hides the
 *   entries of the other interface's steps and numbers the steps (syncToc).
 *
 * Docusaurus marks the active link with table-of-contents__link--active; this
 * module only reads that class, so the highlight logic stays Docusaurus's.
 */

const ACTIVE = "table-of-contents__link--active";

let observer = null;
let mobileObserver = null;
let frame = 0;

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function place(toc) {
  const active = toc.querySelector(`.${ACTIVE}`);
  // offsetParent is null for a link inside a hidden list (the phone layout's
  // collapsed list, or a step of the other interface).
  if (!active || active.offsetParent === null) {
    toc.style.setProperty("--kd-toc-o", "0");
    return;
  }
  toc.style.setProperty("--kd-toc-y", `${active.offsetTop}px`);
  toc.style.setProperty("--kd-toc-h", `${active.offsetHeight}px`);
  toc.style.setProperty("--kd-toc-o", "1");

  // Keep the active heading in view when the list is taller than the window:
  // clear of the pinned "On this page" heading above, and of the fade below.
  const scroller = toc.parentElement;
  if (scroller && scroller.scrollHeight > scroller.clientHeight + 1) {
    const top = active.offsetTop + toc.offsetTop;
    const bottom = top + active.offsetHeight;
    const above = 64;
    const below = 72;
    let next = null;
    if (top - above < scroller.scrollTop) {
      next = Math.max(0, top - above);
    } else if (bottom + below > scroller.scrollTop + scroller.clientHeight) {
      next = bottom + below - scroller.clientHeight;
    }
    if (next !== null) {
      scroller.scrollTo({
        top: next,
        behavior: reducedMotion() ? "auto" : "smooth",
      });
    }
  }
  fade(scroller);
}

// A fade at the bottom of the list while there is more of it below.
function fade(scroller) {
  if (!scroller) {
    return;
  }
  scroller.classList.toggle(
    "kd-toc-more",
    scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 4
  );
}

function onListScroll(event) {
  fade(event.currentTarget);
}

function update() {
  frame = 0;
  // Before the marker is placed: an entry this hides can't hold the marker.
  // syncToc writes only what changes, so the observer below settles.
  syncToc();
  const tocs = document.querySelectorAll(".table-of-contents");
  tocs.forEach((toc) => {
    place(toc);
    fade(toc.parentElement);
  });
  // Turn the marker's transitions on only after its first position is set,
  // so it doesn't slide in from the top on every page.
  // Add the class only when it is missing: classList.add() writes the class
  // attribute even when nothing changes, which the observer below would see
  // as a change and answer with another update, on every frame.
  requestAnimationFrame(() =>
    tocs.forEach((toc) => {
      if (!toc.classList.contains("kd-toc-ready")) {
        toc.classList.add("kd-toc-ready");
      }
    })
  );
}

function schedule() {
  if (!frame) {
    frame = requestAnimationFrame(update);
  }
}

// The phone layout's "On this page" list is added to the page only when the
// reader opens it, after attach() has run. Watch its container, and attach
// again when the list appears, so it gets the same treatment.
function watchMobile() {
  if (mobileObserver) {
    mobileObserver.disconnect();
    mobileObserver = null;
  }
  const holder = document.querySelector(".theme-doc-toc-mobile");
  if (!holder) {
    return;
  }
  let had = Boolean(holder.querySelector(".table-of-contents"));
  mobileObserver = new MutationObserver(() => {
    const has = Boolean(holder.querySelector(".table-of-contents"));
    if (has !== had) {
      had = has;
      attach();
    }
  });
  mobileObserver.observe(holder, {subtree: true, childList: true});
}

function attach() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
  const tocs = document.querySelectorAll(".table-of-contents");
  if (!tocs.length) {
    return;
  }
  observer = new MutationObserver(schedule);
  tocs.forEach((toc) => {
    toc.classList.remove("kd-toc-ready");
    if (toc.parentElement) {
      toc.parentElement.removeEventListener("scroll", onListScroll);
      toc.parentElement.addEventListener("scroll", onListScroll, {
        passive: true,
      });
    }
    observer.observe(toc, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "hidden"],
    });
  });
  schedule();
}

function onClick(event) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    reducedMotion()
  ) {
    return;
  }
  const link =
    event.target.closest && event.target.closest(".table-of-contents__link");
  if (!link || !link.hash) {
    return;
  }
  let target = null;
  try {
    target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
  } catch {
    target = null;
  }
  if (!target) {
    return;
  }
  event.preventDefault();
  // scroll-margin-top on headings (custom.css) keeps it clear of the header.
  target.scrollIntoView({behavior: "smooth", block: "start"});
  window.history.pushState(null, "", link.hash);
}

if (ExecutionEnvironment.canUseDOM) {
  document.addEventListener("click", onClick);
  window.addEventListener("resize", schedule, {passive: true});
}

export function onRouteDidUpdate() {
  if (!ExecutionEnvironment.canUseDOM) {
    return;
  }
  // The new page's list is in the DOM one frame after the route settles.
  requestAnimationFrame(() => {
    attach();
    watchMobile();
  });
}
