export const NAVIGATE_SECTION_EVENT = "dayos:navigate-section";

export function handleInternalHashClick(event, href) {
  if (
    !href
    || !href.startsWith("#")
    || event.defaultPrevented
    || event.button !== 0
    || event.metaKey
    || event.ctrlKey
    || event.shiftKey
    || event.altKey
  ) {
    return;
  }

  let targetId = href.slice(1);
  try {
    targetId = decodeURIComponent(targetId);
  } catch { /* Preserve raw fragment if percent-encoding is malformed. */ }
  if (!targetId) return;

  const target = targetId !== "life" && targetId !== "top"
    ? document.getElementById(targetId)
    : null;
  if (targetId !== "life" && targetId !== "top" && !target) return;

  event.preventDefault();
  const navEvent = new CustomEvent(NAVIGATE_SECTION_EVENT, {
    detail: { targetId },
    cancelable: true,
  });
  window.dispatchEvent(navEvent);

  if (!navEvent.defaultPrevented && target) {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    window.scrollTo({
      top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - 112),
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }
}
