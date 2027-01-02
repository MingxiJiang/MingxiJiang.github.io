import { useLayoutEffect } from "react";
import { isBodyScrollLocked } from "../utils/scrollMetrics";

const REVEAL_SELECTOR = "[data-reveal]";
const INITIAL_REVEAL_RATIO = 0.92;

export default function useScrollReveal(containerRef, watchKey = "") {
  useLayoutEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return undefined;

    const root = containerRef?.current || document.body || document.documentElement;
    if (!root) return undefined;

    const revealAllNow = () => {
      document.documentElement.classList.remove("has-reveal");
      root.querySelectorAll(REVEAL_SELECTOR).forEach((node) => {
        node.classList.add("is-revealed");
      });
    };

    const mediaQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mediaQuery?.matches || typeof IntersectionObserver === "undefined") {
      revealAllNow();
      return undefined;
    }

    const observedNodes = new WeakSet();

    // Half-plane reveal observer: reveals once the top enters at least 8% above viewport bottom
    // (or anywhere above the viewport, including single-frame instant jumps).
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
          }
        });
      },
      { threshold: 0, rootMargin: "200000px 0px -8% 0px" },
    );

    // Half-plane reset observer: resets only when completely off-screen at least 32px BELOW
    // the viewport bottom, leaving elements above the viewport crisp while scrolling back up.
    const resetObserver = new IntersectionObserver(
      (entries) => {
        if (isBodyScrollLocked()) return;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            entry.target.classList.remove("is-revealed");
          }
        });
      },
      { threshold: 0, rootMargin: "200000px 0px 32px 0px" },
    );

    const registerNode = (node) => {
      if (!(node instanceof Element) || !node.hasAttribute("data-reveal") || observedNodes.has(node)) {
        return false;
      }
      const rect = node.getBoundingClientRect();
      if (rect.top <= window.innerHeight * INITIAL_REVEAL_RATIO) {
        node.classList.add("is-revealed");
      } else {
        node.classList.remove("is-revealed");
      }
      observedNodes.add(node);
      revealObserver.observe(node);
      resetObserver.observe(node);
      return true;
    };

    const unregisterNode = (node) => {
      if (!(node instanceof Element) || !observedNodes.has(node)) return;
      revealObserver.unobserve(node);
      resetObserver.unobserve(node);
      observedNodes.delete(node);
      node.classList.remove("is-revealed");
    };

    // Pre-mark already-visible and above-viewport elements BEFORE enabling html.has-reveal
    // to prevent mount or view-switch opacity flicker.
    const initialNodes = Array.from(root.querySelectorAll(REVEAL_SELECTOR));
    const initialThreshold = window.innerHeight * INITIAL_REVEAL_RATIO;

    initialNodes.forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.top <= initialThreshold) {
        node.classList.add("is-revealed");
      } else {
        node.classList.remove("is-revealed");
      }
    });

    if (initialNodes.length > 0) {
      document.documentElement.classList.add("has-reveal");
      initialNodes.forEach((node) => {
        observedNodes.add(node);
        revealObserver.observe(node);
        resetObserver.observe(node);
      });
    }

    // Watch dynamically added, removed, or attribute-toggled [data-reveal] nodes
    // (Owner Studio edits, publication filter switches, language/layout toggles).
    let mutationObserver = null;
    if (typeof MutationObserver !== "undefined") {
      mutationObserver = new MutationObserver((mutations) => {
        let registeredAny = false;
        mutations.forEach((mutation) => {
          if (mutation.type === "attributes") {
            const target = mutation.target;
            if (target instanceof Element) {
              if (target.hasAttribute("data-reveal")) {
                if (registerNode(target)) registeredAny = true;
              } else {
                unregisterNode(target);
              }
            }
            return;
          }

          mutation.removedNodes.forEach((removed) => {
            if (!(removed instanceof Element)) return;
            if (observedNodes.has(removed)) unregisterNode(removed);
            if (removed.childElementCount > 0) {
              removed.querySelectorAll(REVEAL_SELECTOR).forEach(unregisterNode);
            }
          });

          mutation.addedNodes.forEach((added) => {
            if (!(added instanceof Element)) return;
            if (added.hasAttribute("data-reveal") && registerNode(added)) {
              registeredAny = true;
            }
            if (added.childElementCount > 0) {
              added.querySelectorAll(REVEAL_SELECTOR).forEach((child) => {
                if (registerNode(child)) registeredAny = true;
              });
            }
          });
        });

        if (registeredAny) {
          document.documentElement.classList.add("has-reveal");
        }
      });
      mutationObserver.observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["data-reveal"],
      });
    }

    const onMotionPreferenceChange = (event) => {
      if (!event.matches) return;
      revealObserver.disconnect();
      resetObserver.disconnect();
      mutationObserver?.disconnect();
      revealAllNow();
    };
    mediaQuery?.addEventListener?.("change", onMotionPreferenceChange);

    return () => {
      revealObserver.disconnect();
      resetObserver.disconnect();
      mutationObserver?.disconnect();
      mediaQuery?.removeEventListener?.("change", onMotionPreferenceChange);
    };
  }, [containerRef, watchKey]);
}
