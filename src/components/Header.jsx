import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Award,
  BookOpen,
  BookOpenCheck,
  BriefcaseBusiness,
  Camera,
  FolderKanban,
  GraduationCap,
  Moon,
  Newspaper,
  Sun,
  UserRound,
} from "lucide-react";
import "../css/Header.css";
import { isSectionVisible, useSiteConfig } from "../siteConfig";
import useColorMode from "../hooks/useColorMode";
import useLanguage from "../hooks/useLanguage";
import { getEffectiveScrollY } from "../utils/scrollMetrics";

export default function Header({
  activeView = "academic",
  activeSectionId = "about",
  onNavigateView,
}) {
  const { hero, education, awards, service, life } = useSiteConfig();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [onDarkSurface, setOnDarkSurface] = useState(false);
  const [glider, setGlider] = useState({ left: 0, width: 0, visible: false });
  const [hasGliderTransition, setHasGliderTransition] = useState(false);
  const [colorMode, toggleColorMode] = useColorMode();
  const { isZh, toggleLanguage, zh } = useLanguage();

  const headerRef = useRef(null);
  const navRef = useRef(null);
  const hamburgerRef = useRef(null);

  const academicNav = useMemo(() => [
    { id: "about", label: "Overview", zhLabel: "关于我", icon: UserRound },
    { id: "news", label: "Highlights", zhLabel: "动态", icon: Newspaper },
    { id: "publications", label: "Publications", zhLabel: "论文", icon: BookOpen },
    { id: "projects", label: "Projects", zhLabel: "项目", icon: FolderKanban },
    { id: "experience", label: "Experience", zhLabel: "经历", icon: BriefcaseBusiness },
    ...(isSectionVisible(education) ? [{ id: "education", label: "Education", zhLabel: "教育", icon: GraduationCap }] : []),
    ...(isSectionVisible(awards) ? [{ id: "awards", label: "Awards", zhLabel: "荣誉", icon: Award }] : []),
    ...(service?.enabled !== false ? [{ id: "service", label: "Service", zhLabel: "服务", icon: BookOpenCheck }] : []),
  ], [education, awards, service]);

  const resolvedAcademicSectionId = useMemo(() => {
    if (academicNav.some((item) => item.id === activeSectionId)) {
      return activeSectionId;
    }
    if (activeSectionId === "daily-papers") return "projects";
    if (activeSectionId === "beyond-research") {
      return academicNav[academicNav.length - 1]?.id ?? "about";
    }
    return activeSectionId;
  }, [academicNav, activeSectionId]);

  const showLife = life?.enabled === true;
  const totalNavCount = academicNav.length + (showLife ? 1 : 0);

  const ModeIcon = colorMode === "dark" ? Sun : Moon;
  const modeLabel = colorMode === "dark"
    ? (isZh ? zh.ui.actions.switchToLight : "Switch to light mode")
    : (isZh ? zh.ui.actions.switchToDark : "Switch to dark mode");
  const langLabel = isZh ? zh.ui.actions.switchLang : "切换到中文";
  const brandMonogram = isZh ? (zh.hero?.name ?? hero.name) : hero.name;
  const brandAriaLabel = isZh
    ? `${zh.hero?.name ?? hero.name}，返回顶部`
    : `${hero.name}, scroll to top`;
  const menuAriaLabel = menuOpen
    ? (isZh ? "关闭导航菜单" : "Close menu")
    : (isZh ? "打开导航菜单" : "Open menu");

  const primaryCta = hero.primaryLinks?.[0];
  const primaryCtaLabel = primaryCta
    ? (isZh ? (zh.hero?.primaryLinks?.[primaryCta.label] ?? primaryCta.label) : primaryCta.label)
    : (isZh ? "浏览论文" : "Publications");

  const measureGlider = useCallback(() => {
    const navEl = navRef.current;
    const isDesktop = typeof window !== "undefined" && (
      typeof window.matchMedia === "function"
        ? window.matchMedia("(min-width: 821px)").matches
        : window.innerWidth > 820
    );
    if (!navEl || !isDesktop) {
      setGlider((prev) => (prev.visible ? { left: 0, width: 0, visible: false } : prev));
      setHasGliderTransition(false);
      return;
    }

    const activeEl = navEl.querySelector(".nav-item.is-active");
    if (!activeEl) {
      setGlider((prev) => (prev.visible ? { left: 0, width: 0, visible: false } : prev));
      setHasGliderTransition(false);
      return;
    }

    const left = activeEl.offsetLeft;
    const width = activeEl.offsetWidth;
    if (width <= 0) {
      setGlider((prev) => (prev.visible ? { left: 0, width: 0, visible: false } : prev));
      setHasGliderTransition(false);
      return;
    }

    setGlider((prev) =>
      prev.visible && prev.left === left && prev.width === width
        ? prev
        : { left, width, visible: true },
    );
  }, []);

  useLayoutEffect(() => {
    measureGlider();
  }, [measureGlider, resolvedAcademicSectionId, activeSectionId, activeView, isZh, totalNavCount]);

  useEffect(() => {
    if (!glider.visible || hasGliderTransition) return undefined;
    let frame1 = null;
    let frame2 = null;
    frame1 = window.requestAnimationFrame(() => {
      frame2 = window.requestAnimationFrame(() => {
        setHasGliderTransition(true);
      });
    });
    return () => {
      if (frame1 !== null) window.cancelAnimationFrame(frame1);
      if (frame2 !== null) window.cancelAnimationFrame(frame2);
    };
  }, [glider.visible, hasGliderTransition]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return undefined;

    let rafId = null;
    const scheduleMeasure = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        measureGlider();
      });
    };

    const resizeObserver = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(scheduleMeasure)
      : null;
    resizeObserver?.observe(navEl);
    if (headerRef.current) resizeObserver?.observe(headerRef.current);
    window.addEventListener("resize", scheduleMeasure, { passive: true });

    let cancelled = false;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) scheduleMeasure();
      });
    }

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", scheduleMeasure);
    };
  }, [measureGlider]);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        hamburgerRef.current?.focus();
      }
    };

    const handlePointerDown = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    const handleResize = () => {
      const isDesktop = typeof window.matchMedia === "function"
        ? window.matchMedia("(min-width: 821px)").matches
        : window.innerWidth > 820;
      if (isDesktop) {
        setMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [menuOpen]);

  useEffect(() => {
    let rafId = null;
    const probeSurface = () => {
      rafId = null;
      setScrolled(getEffectiveScrollY() >= 12);
      if (colorMode === "dark") {
        setOnDarkSurface(true);
        return;
      }
      const probeY = 56;
      const darkSections = document.querySelectorAll('[data-header-theme="dark"]');
      let overDark = false;
      for (const section of darkSections) {
        const rect = section.getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom >= probeY) {
          overDark = true;
          break;
        }
      }
      setOnDarkSurface(overDark);
    };

    const scheduleProbe = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(probeSurface);
      }
    };

    probeSurface();
    window.addEventListener("scroll", scheduleProbe, { passive: true });
    window.addEventListener("resize", scheduleProbe, { passive: true });
    const resizeObserver = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(scheduleProbe)
      : null;
    resizeObserver?.observe(document.body);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleProbe);
      window.removeEventListener("resize", scheduleProbe);
      resizeObserver?.disconnect();
    };
  }, [colorMode, activeView]);

  const handleAcademicClick = (id) => {
    setMenuOpen(false);
    if (onNavigateView) {
      onNavigateView("academic", id === "about" ? "top" : id);
      return;
    }
    if (id === "about") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const target = document.getElementById(id);
    if (target) {
      window.scrollTo({
        top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - 104),
        behavior: "smooth",
      });
    }
  };

  const handleLifeClick = () => {
    setMenuOpen(false);
    if (onNavigateView) onNavigateView("life");
  };

  const gliderStyle = glider.visible
    ? {
        width: `${glider.width}px`,
        transform: `translate3d(${glider.left}px, 0, 0)`,
      }
    : undefined;

  return (
    <header
      ref={headerRef}
      style={{ "--nav-count": totalNavCount }}
      className={`header-wrapper${scrolled ? " is-scrolled" : ""}${onDarkSurface ? " is-on-dark" : ""}${menuOpen ? " menu-open" : ""}`}
    >
      <div className="header-bar">
        <div className="header-brand-zone">
          <button
            type="button"
            className="header-name brand-button"
            aria-label={brandAriaLabel}
            onClick={() => {
              setMenuOpen(false);
              if (onNavigateView) {
                onNavigateView("academic", "top");
              } else {
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
          >
            <span className="brand-monogram">{brandMonogram}</span>
          </button>
        </div>

        <div className="header-nav-pill">
          <nav
            ref={navRef}
            id="primary-navigation"
            className={`header-nav${menuOpen ? " show" : ""}${glider.visible ? " has-glider" : ""}${glider.visible && hasGliderTransition ? " has-glider-transition" : ""}`}
            aria-label={isZh ? "页面导航" : "Primary navigation"}
          >
            <span
              className="nav-active-glider"
              aria-hidden="true"
              style={gliderStyle}
            />
            {academicNav.map((item) => {
              const Icon = item.icon;
              const label = isZh ? (item.zhLabel ?? zh.ui.nav[item.id] ?? item.label) : item.label;
              const isActive = activeView === "academic" && resolvedAcademicSectionId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item${isActive ? " is-active" : ""}`}
                  aria-current={isActive ? "location" : undefined}
                  onClick={() => handleAcademicClick(item.id)}
                >
                  <span className="nav-item-content">
                    <Icon aria-hidden="true" />
                    {label}
                  </span>
                </button>
              );
            })}
            {showLife && (
              <button
                type="button"
                className={`nav-item nav-item-life${activeView === "life" ? " is-active" : ""}`}
                aria-current={activeView === "life" ? "page" : undefined}
                onClick={handleLifeClick}
              >
                <span className="nav-item-content">
                  <Camera aria-hidden="true" />
                  {isZh ? (zh.ui.nav.life ?? "生活") : "Life"}
                </span>
              </button>
            )}
          </nav>
        </div>

        <div className="header-cta-zone header-actions">
          <button type="button" className="lang-toggle" aria-label={langLabel} title={langLabel} onClick={toggleLanguage}>
            {isZh ? "EN" : "中文"}
          </button>
          <button type="button" className="theme-toggle" aria-label={modeLabel} title={modeLabel} onClick={toggleColorMode}>
            <ModeIcon aria-hidden="true" size={15} strokeWidth={1.8} />
          </button>
          {primaryCta ? (
            <a
              className="header-primary-cta"
              href={primaryCta.url}
              target="_blank"
              rel="noreferrer"
            >
              <span>{primaryCtaLabel}</span>
              <ArrowUpRight size={14} strokeWidth={2.2} aria-hidden="true" />
            </a>
          ) : (
            <button
              type="button"
              className="header-primary-cta"
              onClick={() => handleAcademicClick("publications")}
            >
              <span>{primaryCtaLabel}</span>
            </button>
          )}
          <button
            ref={hamburgerRef}
            type="button"
            className={`hamburger${menuOpen ? " open" : ""}`}
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuAriaLabel}
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
          >
            <span className="bar bar1" />
            <span className="bar bar2" />
            <span className="bar bar3" />
          </button>
        </div>
      </div>
    </header>
  );
}
