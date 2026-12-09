// Keep the sidebar in step with the page.
//
// Docusaurus expands the right categories but never scrolls the sidebar, so
// after a link, a Next button or a redirect lands on a page deep in the list,
// the highlighted item was below the fold. This scrolls the sidebar's own
// container (never the page) until the current item is in view.
//
// The current item is the link with aria-current="page". The section headers
// ("Guides", "Reference") are also marked active, and sit at the top, so
// looking for "the first active link" finds the header and never scrolls.
//
// A page that is not listed in the sidebar has no current item. It can name
// the item it belongs under in its front matter (sidebar_parent, read by
// src/theme/DocItem); that item is then highlighted instead.
import ExecutionEnvironment from "@docusaurus/ExecutionEnvironment";

const SIDEBAR = ".theme-doc-sidebar-container";
const STAND_IN = "kd-sidebar-standin";
const EDGE = 72; // px of sidebar kept clear above and below the item

let timers = [];

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const samePage = (a, b) => a.replace(/\/+$/, "") === b.replace(/\/+$/, "");

function scrollParent(el) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight) {
      return p;
    }
  }
  return null;
}

// The item for a page that isn't in the sidebar: the one its front matter names.
function standIn(sidebar) {
  const host = document.querySelector("[data-sidebar-parent]");
  const wanted = host && host.getAttribute("data-sidebar-parent");
  sidebar.querySelectorAll(`.${STAND_IN}`).forEach((el) => {
    if (!wanted || !samePage(el.getAttribute("href") || "", wanted)) {
      el.classList.remove(STAND_IN);
    }
  });
  if (!wanted) return null;
  const link = [...sidebar.querySelectorAll("a.menu__link[href]")].find((a) =>
    samePage(a.getAttribute("href"), wanted)
  );
  if (link && !link.classList.contains(STAND_IN)) {
    link.classList.add(STAND_IN);
  }
  return link || null;
}

function currentItem(sidebar) {
  return (
    sidebar.querySelector('a.menu__link[aria-current="page"]') ||
    standIn(sidebar)
  );
}

function reveal(smooth) {
  const sidebar = document.querySelector(SIDEBAR);
  if (!sidebar) return;
  // Clear a stand-in left from the page before, even when this page has its
  // own item.
  if (sidebar.querySelector('a.menu__link[aria-current="page"]')) {
    sidebar
      .querySelectorAll(`.${STAND_IN}`)
      .forEach((el) => el.classList.remove(STAND_IN));
  }
  const link = currentItem(sidebar);
  if (!link || link.offsetParent === null) return;
  const box = scrollParent(link);
  if (!box) return;
  const a = link.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  if (a.top >= b.top + EDGE && a.bottom <= b.bottom - EDGE) return;
  const top =
    box.scrollTop + (a.top - b.top) - box.clientHeight / 2 + a.height / 2;
  box.scrollTo({
    top: Math.max(0, top),
    behavior: smooth && !reducedMotion() ? "smooth" : "auto",
  });
}

export function onRouteDidUpdate({location, previousLocation}) {
  if (!ExecutionEnvironment.canUseDOM) return;
  if (previousLocation && previousLocation.pathname === location.pathname)
    return;
  timers.forEach(clearTimeout);
  // The new sidebar, and a category that is still sliding open, settle a
  // little after the route does: look again a few times instead of once.
  const smooth = Boolean(previousLocation);
  timers = [0, 120, 400, 900].map((ms) =>
    setTimeout(() => window.requestAnimationFrame(() => reveal(smooth)), ms)
  );
}
