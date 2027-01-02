import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Header from "./components/Header";
import Hero from "./components/Hero";
import About from "./components/About";
import Publications from "./components/Publications";
import Experience from "./components/Experience";
import Footer from "./components/Footer";
import "./App.css";
import "./css/Typography.css";
import News from "./components/News.jsx";
import Projects, { AcademicService } from "./components/Projects.jsx";
import AcademicBackground from "./components/AcademicBackground.jsx";
import LifeJournal, { LifeHomeStrip } from "./components/LifeJournal.jsx";
import { isSectionVisible, useSiteConfig } from "./siteConfig";
import { isDailyPapersVisible } from "./utils/sectionVisibility";
import useActiveSection from "./hooks/useActiveSection";
import useScrollReveal from "./hooks/useScrollReveal";
import { NAVIGATE_SECTION_EVENT } from "./utils/internalNavigation";

const AcademicStudio = lazy(() => import("./studio/AcademicStudio"));
const STUDIO_DRAFT_BACKUP_KEY = "anleeno_studio_draft_backup_v1";

function readInitialView() {
  if (typeof window === "undefined") return "academic";
  return window.location.hash === "#life" ? "life" : "academic";
}

function readInitialStudioOpen() {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get("studio") === "1" || window.location.hash === "#studio") return true;
  try {
    return Boolean(window.sessionStorage?.getItem(STUDIO_DRAFT_BACKUP_KEY));
  } catch {
    return false;
  }
}

function getPreferredScrollBehavior() {
  if (typeof window === "undefined") return "auto";
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ? "instant"
    : "smooth";
}

function getFixedHeaderClearance() {
  if (typeof document === "undefined") return 112;
  const headerEl = document.querySelector(".header-wrapper");
  const headerHeight = headerEl ? Math.ceil(headerEl.getBoundingClientRect().height) : 80;
  return Math.max(112, headerHeight + 24);
}

function replaceLocationHash(nextHash) {
  if (typeof window === "undefined") return;
  const normalized = nextHash ? (nextHash.startsWith("#") ? nextHash : `#${nextHash}`) : "";
  if (window.location.hash === normalized) return;
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${window.location.search}${normalized}`,
  );
}

function App() {
  const { education, awards, service, recommendations, life } = useSiteConfig();
  const [activeView, setActiveView] = useState(readInitialView);
  const [studioOpen, setStudioOpen] = useState(readInitialStudioOpen);
  const [studioInitialTab, setStudioInitialTab] = useState("life");
  const appRef = useRef(null);
  const pendingScrollCancelRef = useRef(null);
  const sectionIdsRef = useRef([]);

  const showLifeStrip = Boolean(
    life?.enabled && life?.showOnAcademicHome && Array.isArray(life.posts) && life.posts.length > 0,
  );

  const sectionIds = useMemo(() => [
    "about",
    "news",
    "publications",
    "projects",
    ...(isDailyPapersVisible(recommendations) ? ["daily-papers"] : []),
    "experience",
    ...(isSectionVisible(education) ? ["education"] : []),
    ...(isSectionVisible(awards) ? ["awards"] : []),
    ...(service?.enabled !== false ? ["service"] : []),
    ...(showLifeStrip ? ["beyond-research"] : []),
  ], [education, awards, service, recommendations, showLifeStrip]);

  useEffect(() => {
    sectionIdsRef.current = sectionIds;
  }, [sectionIds]);

  const [activeSectionId, setActiveSectionId] = useActiveSection(activeView, sectionIds);
  useScrollReveal(appRef, activeView);

  const cancelPendingScroll = useCallback(() => {
    if (pendingScrollCancelRef.current) {
      pendingScrollCancelRef.current();
      pendingScrollCancelRef.current = null;
    }
  }, []);

  const scrollToSection = useCallback((sectionId, behavior = getPreferredScrollBehavior()) => {
    if (typeof window === "undefined") return;
    if (!sectionId || sectionId === "top" || sectionId === "about") {
      window.scrollTo({ top: 0, behavior });
      return;
    }
    const target = document.getElementById(sectionId);
    if (!target) return;
    const clearance = getFixedHeaderClearance();
    window.scrollTo({
      top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - clearance),
      behavior,
    });
  }, []);

  const scheduleScrollAfterMount = useCallback((sectionId, behavior) => {
    cancelPendingScroll();
    if (typeof window === "undefined") return;

    let frame1 = null;
    let frame2 = null;
    let cancelled = false;

    const cleanup = () => {
      cancelled = true;
      if (frame1 !== null) window.cancelAnimationFrame(frame1);
      if (frame2 !== null) window.cancelAnimationFrame(frame2);
    };
    pendingScrollCancelRef.current = cleanup;

    frame1 = window.requestAnimationFrame(() => {
      frame1 = null;
      if (cancelled) return;
      frame2 = window.requestAnimationFrame(() => {
        frame2 = null;
        if (cancelled) return;
        pendingScrollCancelRef.current = null;
        scrollToSection(sectionId, behavior);
      });
    });
  }, [cancelPendingScroll, scrollToSection]);

  useEffect(() => () => cancelPendingScroll(), [cancelPendingScroll]);

  const openStudio = useCallback((tab = "profile") => {
    setStudioInitialTab(tab);
    setStudioOpen(true);
  }, []);

  const closeStudio = useCallback(() => {
    setStudioOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      let changed = false;
      if (url.searchParams.has("studio")) {
        url.searchParams.delete("studio");
        changed = true;
      }
      if (url.hash === "#studio") {
        url.hash = "";
        changed = true;
      }
      if (changed) {
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      }
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const rawHash = window.location.hash;
      if (rawHash === "#life") {
        cancelPendingScroll();
        setActiveView("life");
        window.scrollTo({ top: 0, behavior: "instant" });
        return;
      }
      if (rawHash === "#studio") {
        setStudioInitialTab("profile");
        setStudioOpen(true);
        return;
      }
      let targetId = rawHash.replace(/^#/, "");
      try {
        targetId = decodeURIComponent(targetId);
      } catch { /* Preserve raw fragment if percent-encoding is malformed. */ }
      setActiveView("academic");
      if (!targetId || targetId === "about" || targetId === "top") {
        setActiveSectionId("about");
        scheduleScrollAfterMount("top", getPreferredScrollBehavior());
        return;
      }
      if (sectionIdsRef.current.includes(targetId)) {
        setActiveSectionId(targetId);
      }
      scheduleScrollAfterMount(targetId, getPreferredScrollBehavior());
    };
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [cancelPendingScroll, scheduleScrollAfterMount, setActiveSectionId]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === "e") {
        event.preventDefault();
        if (studioOpen) closeStudio();
        else setStudioOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [studioOpen, closeStudio]);

  const handleNavigateView = useCallback((nextView, sectionId) => {
    cancelPendingScroll();
    const wasLife = activeView === "life";
    const smoothBehavior = getPreferredScrollBehavior();

    if (nextView === "life") {
      setActiveView("life");
      replaceLocationHash("#life");
      if (typeof window !== "undefined") {
        // Instant reset when entering Life from Academic prevents flashing scrolled-down content;
        // smooth-scroll back to top when already on Life.
        window.scrollTo({ top: 0, behavior: wasLife ? smoothBehavior : "instant" });
      }
      return;
    }

    setActiveView("academic");

    // When already on Academic and no section target was requested (e.g. switching Owner Studio tabs),
    // preserve the current scroll position and only clear a stale #life hash.
    if (!sectionId && !wasLife) {
      if (typeof window !== "undefined" && window.location.hash === "#life") {
        replaceLocationHash("");
      }
      return;
    }

    const isTopTarget = !sectionId || sectionId === "top" || sectionId === "about";
    if (isTopTarget) {
      setActiveSectionId("about");
      replaceLocationHash("");
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: wasLife ? "instant" : smoothBehavior });
      }
      return;
    }

    if (sectionIdsRef.current.includes(sectionId)) {
      setActiveSectionId(sectionId);
    }
    replaceLocationHash(`#${sectionId}`);

    if (wasLife) {
      scheduleScrollAfterMount(sectionId, smoothBehavior);
    } else {
      scrollToSection(sectionId, smoothBehavior);
    }
  }, [activeView, cancelPendingScroll, scheduleScrollAfterMount, scrollToSection, setActiveSectionId]);

  useEffect(() => {
    const onNavigateSection = (event) => {
      event.preventDefault();
      const targetId = event.detail?.targetId;
      if (targetId === "life") {
        handleNavigateView("life");
        return;
      }
      if (!targetId || targetId === "top" || targetId === "about") {
        handleNavigateView("academic", "top");
        return;
      }
      if (sectionIdsRef.current.includes(targetId)) {
        handleNavigateView("academic", targetId);
        return;
      }
      const targetEl = document.getElementById(targetId);
      const owningSection = targetEl?.closest("section[id]")?.id;
      if (owningSection && sectionIdsRef.current.includes(owningSection)) {
        setActiveSectionId(owningSection);
      }
      replaceLocationHash(`#${targetId}`);
      scrollToSection(targetId, getPreferredScrollBehavior());
    };
    window.addEventListener(NAVIGATE_SECTION_EVENT, onNavigateSection);
    return () => {
      window.removeEventListener(NAVIGATE_SECTION_EVENT, onNavigateSection);
    };
  }, [handleNavigateView, scrollToSection, setActiveSectionId]);

  return (
    <div className="App" ref={appRef}>
      <Header
        activeView={activeView}
        activeSectionId={activeSectionId}
        onNavigateView={handleNavigateView}
      />

      <main className="apple-main">
        <div key={activeView} className="dayos-view-shell">
          {activeView === "life" ? (
            <div className="apple-band is-stone is-life-band">
              <div className="apple-stage is-life-stage">
                <LifeJournal
                  onBackToAcademic={() => handleNavigateView("academic", "top")}
                  onOpenStudioPost={() => openStudio("life")}
                />
              </div>
            </div>
          ) : (
            <>
              <div className="apple-band is-canvas is-hero-band">
                <div className="apple-stage is-hero-stage">
                  <Hero />
                </div>
              </div>

              <div className="apple-band dayos-dark-curtain is-carousel-band" data-header-theme="dark">
                <div className="apple-stage">
                  <About />
                </div>

                <div className="dayos-curtain-section">
                  <News />
                </div>

                <div className="apple-stage dayos-curtain-section">
                  <Publications />
                </div>

                <div className="dayos-curtain-section">
                  <Projects />
                </div>
              </div>

              <div className="apple-band is-canvas is-cv-band">
                <div className="apple-stage">
                  <Experience />
                  <AcademicBackground />
                  <AcademicService />
                </div>
              </div>

              {showLifeStrip && (
                <div className="apple-band is-canvas is-closing-band is-carousel-band">
                  <LifeHomeStrip
                    onOpenLifeView={() => handleNavigateView("life")}
                    onOpenStudioPost={() => openStudio("life")}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <Footer onOpenStudio={openStudio} />

      {studioOpen && (
        <Suspense fallback={null}>
          <AcademicStudio
            initialTab={studioInitialTab}
            onClose={closeStudio}
            onNavigateView={handleNavigateView}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
