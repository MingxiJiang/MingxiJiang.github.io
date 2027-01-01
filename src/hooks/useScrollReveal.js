import { useLayoutEffect } from "react";

export default function useScrollReveal(containerRef, watchKey = "") {
  useLayoutEffect(() => {
    if (typeof window === "undefined") return undefined;
    const root = containerRef?.current || document;
    const nodes = Array.from(root.querySelectorAll("[data-reveal]"));
    if (!nodes.length) return undefined;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      document.documentElement.classList.remove("has-reveal");
      nodes.forEach((node) => node.classList.add("is-revealed"));
      return undefined;
    }

    // Reveal already-visible elements BEFORE enabling html.has-reveal to prevent mount/view-switch flicker
    const initialThreshold = window.innerHeight * 0.96;
    const pending = [];
    nodes.forEach((node) => {
      if (node.classList.contains("is-revealed")) return;
      const rect = node.getBoundingClientRect();
      if (rect.top <= initialThreshold) {
        node.classList.add("is-revealed");
      } else {
        pending.push(node);
      }
    });

    if (!pending.length) return undefined;

    document.documentElement.classList.add("has-reveal");

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -4% 0px" },
    );

    pending.forEach((node) => observer.observe(node));

    return () => {
      observer.disconnect();
    };
  }, [containerRef, watchKey]);
}
