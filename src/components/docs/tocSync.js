// Keeps the "On this page" list in step with the page:
// - a heading inside a hidden <CLI>, <Console> or <VSCode> block (the other
//   interface) hides its entry, so the list matches what the reader sees;
// - a <Steps> heading gets the kd-toc-step class, which numbers it the way the
//   page numbers the step (src/css/docs-components.css).
export function syncToc() {
  if (typeof document === "undefined") {
    return;
  }
  document
    .querySelectorAll('.table-of-contents a[href^="#"]')
    .forEach((link) => {
      const li = link.closest("li");
      let heading = null;
      try {
        heading = document.getElementById(
          decodeURIComponent(link.getAttribute("href").slice(1))
        );
      } catch {
        heading = null;
      }
      if (!li || !heading) {
        return;
      }
      li.hidden = Boolean(heading.closest(".kd-iface[hidden]"));
      const parent = heading.parentElement;
      const isStep =
        heading.tagName === "H3" &&
        Boolean(
          parent &&
            (parent.classList.contains("kd-steps") ||
              (parent.classList.contains("kd-iface") &&
                parent.parentElement?.classList.contains("kd-steps")))
        );
      link.classList.toggle("kd-toc-step", isStep);
    });
}
