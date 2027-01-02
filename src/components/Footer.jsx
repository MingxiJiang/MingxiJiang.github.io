import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronRight, Lock } from "lucide-react";
import "../css/Footer.css";
import { useSiteConfig } from "../siteConfig";
import useLanguage from "../hooks/useLanguage";
import { getEffectiveScrollY } from "../utils/scrollMetrics";

export default function Footer({ onOpenStudio }) {
  const { site, hero } = useSiteConfig();
  const year = new Date().getFullYear();
  const [showBackToTop, setShowBackToTop] = useState(false);
  const backToTopRef = useRef(null);
  const { isZh, zh } = useLanguage();
  const backLabel = isZh ? (zh.ui?.actions?.backToTop ?? "返回顶部") : "Back to top";
  const studioLabel = isZh ? (zh.ui?.actions?.openStudio ?? "编辑主页") : "Owner Studio";
  const displayName = isZh && zh.hero?.name ? zh.hero.name : hero.name;

  useEffect(() => {
    let frameId = null;

    const updateBackToTopVisibility = () => {
      frameId = null;
      setShowBackToTop(getEffectiveScrollY() > 240);
    };

    const scheduleUpdate = () => {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(updateBackToTopVisibility);
      }
    };

    updateBackToTopVisibility();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (frameId !== null) window.cancelAnimationFrame(frameId);
    };
  }, []);

  useEffect(() => {
    if (!showBackToTop && backToTopRef.current && document.activeElement === backToTopRef.current) {
      backToTopRef.current.blur();
    }
  }, [showBackToTop]);

  const handleBackToTop = (event) => {
    event.currentTarget.blur();
    const reducedMotion =
      typeof window !== "undefined" &&
      (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false);
    window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  };

  return (
    <footer className="site-footer" data-header-theme="dark">
      <div className="site-footer-inner">
        <div className="footer-breadcrumb" aria-label="Breadcrumb">
          <span className="footer-brand-crumb">{isZh ? "学术主页" : "Academic Homepage"}</span>
          <ChevronRight size={13} strokeWidth={1.8} aria-hidden="true" />
          <span>{displayName}</span>
        </div>

        <div className="site-footer-content">
          <p>© {year} {isZh && zh.hero?.name ? `${zh.hero.name} (${site.copyrightName})` : site.copyrightName}.</p>
          {onOpenStudio && (
            <button
              type="button"
              className="owner-studio-trigger"
              onClick={() => onOpenStudio("profile")}
              aria-label={studioLabel}
              title={`${studioLabel} (⌘⇧E / Ctrl+Shift+E)`}
            >
              <Lock size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>{studioLabel}</span>
            </button>
          )}
        </div>
      </div>

      <button
        ref={backToTopRef}
        className={`back-to-top${showBackToTop ? " is-visible" : ""}`}
        type="button"
        onClick={handleBackToTop}
        aria-label={backLabel}
        aria-hidden={!showBackToTop}
        tabIndex={showBackToTop ? 0 : -1}
        title={backLabel}
      >
        <ArrowUp size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </footer>
  );
}
