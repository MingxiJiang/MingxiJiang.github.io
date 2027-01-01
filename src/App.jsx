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

function App() {
  const { education, awards, service, recommendations, life } = useSiteConfig();
  const [activeView, setActiveView] = useState(readInitialView);
  const [studioOpen, setStudioOpen] = useState(readInitialStudioOpen);
  const [studioInitialTab, setStudioInitialTab] = useState("life");
  const appRef = useRef(null);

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

  const [activeSectionId, setActiveSectionId] = useActiveSection(activeView, sectionIds);
  useScrollReveal(appRef, activeView);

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
      if (window.location.hash === "#life") setActiveView("life");
      else if (window.location.hash === "#studio") {
        setStudioInitialTab("profile");
        setStudioOpen(true);
      } else if (window.location.hash === "" || window.location.hash === "#about") {
        setActiveView("academic");
      }
    };
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === "e") {
        event.preventDefault();
        setStudioOpen((open) => !open);
      }
    };
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const handleNavigateView = useCallback((nextView, sectionId) => {
    if (nextView === "life") {
      setActiveView("life");
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#life`);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    const wasLife = activeView === "life";
    setActiveView("academic");
    if (sectionId && sectionId !== "top") {
      setActiveSectionId(sectionId);
    } else {
      setActiveSectionId("about");
    }

    if (typeof window !== "undefined" && window.location.hash === "#life") {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    }

    const scrollToTarget = () => {
      if (!sectionId || sectionId === "top" || sectionId === "about") {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const target = document.getElementById(sectionId);
      if (target) {
        window.scrollTo({
          top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - 104),
          behavior: "smooth",
        });
      }
    };

    if (wasLife) {
      requestAnimationFrame(() => requestAnimationFrame(scrollToTarget));
    } else {
      scrollToTarget();
    }
  }, [activeView, setActiveSectionId]);

  return (
    <div className="App" ref={appRef}>
      <Header
        activeView={activeView}
        activeSectionId={activeSectionId}
        onNavigateView={handleNavigateView}
      />

      <main className="apple-main">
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
