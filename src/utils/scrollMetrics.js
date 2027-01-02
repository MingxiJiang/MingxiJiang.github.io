export function isBodyScrollLocked() {
  return typeof document !== "undefined" && document.body?.style.position === "fixed";
}

export function getEffectiveScrollY() {
  if (typeof window === "undefined") return 0;
  if (isBodyScrollLocked()) {
    const lockedTop = Number.parseFloat(document.body.style.top);
    if (Number.isFinite(lockedTop) && lockedTop < 0) {
      return -lockedTop;
    }
  }
  return window.scrollY;
}
