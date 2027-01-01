import React, { useEffect, useState } from "react";
import { ArrowUp, ChevronRight, Lock } from "lucide-react";
import "../css/Footer.css";
import { useSiteConfig } from "../siteConfig";
import useLanguage from "../hooks/useLanguage";

export default function Footer({ onOpenStudio }) {
  const { site, hero } = useSiteConfig();
  const year = new Date().getFullYear();
  const [showBackToTop, setShowBackToTop] = useState(false);
  const { isZh, zh } = useLanguage();
  const backLabel = isZh ? zh.ui.actions.backToTop : "Back to top";
  const studioLabel = isZh ? (zh.ui.actions.openStudio ?? "编辑主页") : "Owner Studio";
  const displayName = isZh && zh.hero?.name ? zh.hero.name : hero.name;

  useEffect(() => {
    const updateBackToTopVisibility = () => setShowBackToTop(window.scrollY > 240);

    updateBackToTopVisibility();
    window.addEventListener("scroll", updateBackToTopVisibility, { passive: true });
    window.addEventListener("resize", updateBackToTopVisibility, { passive: true });

    return () => {
      window.removeEventListener("scroll", updateBackToTopVisibility);
      window.removeEventListener("resize", updateBackToTopVisibility);
    };
  }, []);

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
        className={`back-to-top${showBackToTop ? " is-visible" : ""}`}
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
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
