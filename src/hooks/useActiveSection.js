import { useCallback, useEffect, useRef, useState } from "react";
import { isBodyScrollLocked } from "../utils/scrollMetrics";

const PROGRAMMATIC_SCROLL_LOCK_MS = 950;

export default function useActiveSection(activeView, sectionIds) {
  const [activeId, setActiveId] = useState("about");
  const lockUntilRef = useRef(0);
  const lockTimerRef = useRef(null);
  const pinnedTargetRef = useRef(null);
  const wasBodyLockedRef = useRef(false);
  const restoreLockUntilRef = useRef(0);

  const clearProgrammaticLock = useCallback(() => {
    lockUntilRef.current = 0;
    restoreLockUntilRef.current = 0;
    pinnedTargetRef.current = null;
    if (lockTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = null;
    }
  }, []);

  const selectSection = useCallback((nextId) => {
    setActiveId(nextId);
    if (typeof window === "undefined") return;
    pinnedTargetRef.current = nextId;
    lockUntilRef.current = Date.now() + PROGRAMMATIC_SCROLL_LOCK_MS;
    if (lockTimerRef.current !== null) {
      window.clearTimeout(lockTimerRef.current);
    }
    lockTimerRef.current = window.setTimeout(() => {
      lockUntilRef.current = 0;
      lockTimerRef.current = null;
    }, PROGRAMMATIC_SCROLL_LOCK_MS);
  }, []);

  useEffect(() => clearProgrammaticLock, [clearProgrammaticLock]);

  useEffect(() => {
    if (activeView !== "academic") return undefined;

    const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);
    const intersecting = new Set();
    let rafId = null;

    const isModalLockedOrRestoring = () => {
      if (isBodyScrollLocked()) {
        wasBodyLockedRef.current = true;
        return true;
      }
      if (wasBodyLockedRef.current) {
        wasBodyLockedRef.current = false;
        restoreLockUntilRef.current = Date.now() + 180;
        return true;
      }
      return Date.now() < restoreLockUntilRef.current;
    };

    const syncActiveSection = (fromObserver = false) => {
      if (isModalLockedOrRestoring()) return;
      if (Date.now() < lockUntilRef.current) return;
      // Preserve an explicitly clicked section (e.g. a short bottom section like #awards)
      // until the user manually scrolls away.
      if (fromObserver && pinnedTargetRef.current) return;

      if (window.scrollY < 140) {
        setActiveId("about");
        return;
      }
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 72;
      if (atBottom && sections.length > 0) {
        setActiveId(sections[sections.length - 1].id);
        return;
      }
      const visible = sections.filter((el) => intersecting.has(el.id));
      if (visible.length > 0) {
        const specific = visible.filter(
          (el) => !visible.some((other) => other !== el && el.contains(other)),
        );
        setActiveId(specific[0].id);
      } else if (sections.length > 0) {
        const passed = sections.filter((el) => el.getBoundingClientRect().top <= 140);
        if (passed.length > 0) {
          setActiveId(passed[passed.length - 1].id);
        }
      }
    };

    const scheduleSync = () => {
      if (isModalLockedOrRestoring()) return;
      if (Date.now() < lockUntilRef.current) return;
      pinnedTargetRef.current = null;
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncActiveSection(false);
      });
    };

    const releaseLockOnManualInput = () => {
      if (lockUntilRef.current > 0 || restoreLockUntilRef.current > 0 || pinnedTargetRef.current) {
        clearProgrammaticLock();
      }
    };

    const releaseLockOnScrollKey = (event) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) {
        releaseLockOnManualInput();
      }
    };

    syncActiveSection(false);
    window.addEventListener("scroll", scheduleSync, { passive: true });
    window.addEventListener("wheel", releaseLockOnManualInput, { passive: true });
    window.addEventListener("touchstart", releaseLockOnManualInput, { passive: true });
    window.addEventListener("keydown", releaseLockOnScrollKey);

    let styleObserver;
    if (typeof MutationObserver !== "undefined" && document.body) {
      styleObserver = new MutationObserver(() => {
        isModalLockedOrRestoring();
      });
      styleObserver.observe(document.body, { attributes: true, attributeFilter: ["style"] });
    }

    let observer;
    if (typeof IntersectionObserver !== "undefined" && sections.length > 0) {
      observer = new IntersectionObserver(
        (entries) => {
          if (isBodyScrollLocked()) {
            wasBodyLockedRef.current = true;
            return;
          }
          entries.forEach((entry) => {
            if (entry.isIntersecting) intersecting.add(entry.target.id);
            else intersecting.delete(entry.target.id);
          });
          syncActiveSection(true);
        },
        { rootMargin: "-64px 0px -58% 0px", threshold: 0 },
      );
      sections.forEach((section) => observer.observe(section));
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("wheel", releaseLockOnManualInput);
      window.removeEventListener("touchstart", releaseLockOnManualInput);
      window.removeEventListener("keydown", releaseLockOnScrollKey);
      if (styleObserver) styleObserver.disconnect();
      if (observer) observer.disconnect();
    };
  }, [activeView, sectionIds, clearProgrammaticLock]);

  return [activeId, selectSection];
}
