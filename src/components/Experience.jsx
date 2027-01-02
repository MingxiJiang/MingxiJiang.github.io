import { useEffect, useRef } from "react";
import "../css/Experience.css";
import { useSiteConfig } from "../siteConfig";
import useLanguage from "../hooks/useLanguage";

export default function Experience() {
  const { experiences } = useSiteConfig();
  const timelineRef = useRef(null);
  const { isZh, zh } = useLanguage();
  const safeExperiences = Array.isArray(experiences) ? experiences : [];
  const displayExperiences = safeExperiences.map((exp, idx) => ({
    ...(isZh && zh.experience?.[idx] ? { ...exp, ...zh.experience[idx], logo: exp.logo } : exp),
    _stableKey: `${exp.organization || "exp"}-${idx}`,
  }));

  useEffect(() => {
    const timeline = timelineRef.current;
    if (!timeline) return;
    const items = Array.from(timeline.querySelectorAll(".timeline-item"));
    if (!items.length) return;
    let frame = null;

    const updateProgress = () => {
      frame = null;
      const lastItem = items.at(-1);
      if (!lastItem) return;
      const bounds = timeline.getBoundingClientRect();
      const readingPosition = window.innerHeight * 0.5;
      const rawTrackHeight =
        lastItem.offsetParent === timeline && lastItem.offsetHeight > 0
          ? lastItem.offsetTop + lastItem.offsetHeight
          : lastItem.getBoundingClientRect().bottom - bounds.top;
      const trackHeight = Math.max(1, rawTrackHeight);
      // Keep the fill tip at the viewport midpoint while the track crosses it.
      const progress = Math.min(1, Math.max(0, (readingPosition - bounds.top) / trackHeight));
      const filledPosition = bounds.top + trackHeight * progress;
      timeline.style.setProperty("--timeline-track-height", `${trackHeight}px`);
      timeline.style.setProperty("--timeline-progress", String(progress));
      let currentIndex = -1;
      items.forEach((item, index) => {
        const yearEl = item.querySelector(".timeline-year");
        const yearRect = yearEl?.getBoundingClientRect();
        const anchorY =
          yearRect && yearRect.height > 0
            ? yearRect.top + yearRect.height / 2
            : item.getBoundingClientRect().top + 36;
        const passed = anchorY <= filledPosition;
        item.classList.toggle("is-passed", passed);
        if (passed) currentIndex = index;
      });
      items.forEach((item, index) =>
        item.classList.toggle("is-current", index === currentIndex && bounds.bottom > 0),
      );
    };

    const scheduleUpdate = () => {
      if (frame === null) frame = window.requestAnimationFrame(updateProgress);
    };

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleUpdate) : null;
    resizeObserver?.observe(timeline);
    updateProgress();

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      resizeObserver?.disconnect();
      if (frame !== null) window.cancelAnimationFrame(frame);
      timeline.style.removeProperty("--timeline-progress");
      timeline.style.removeProperty("--timeline-track-height");
      items.forEach((item) => {
        item.classList.remove("is-passed", "is-current");
      });
    };
  }, [experiences, isZh, displayExperiences.length]);

  return (
    <section className="experience" id="experience" aria-labelledby="experience-heading">
      <h2 className="card-title" id="experience-heading" data-reveal="">
        {isZh ? (zh.ui?.sections?.experience ?? "科研与工作经历") : "Experience"}
      </h2>
      <div className="timeline-container" ref={timelineRef}>
        {displayExperiences.map((experience, expIdx) => (
          <article
            className="timeline-item"
            key={experience._stableKey}
            data-reveal=""
            style={{ "--reveal-delay": `${Math.min(expIdx, 3) * 65}ms` }}
          >
            <div className="timeline-year">{(experience.period || "").slice(0, 4)}</div>
            <div className="timeline-content">
              {experience.logo && (
                <div className="org-logo-container">
                  <img className="org-logo" src={experience.logo} alt={`${experience.organization} logo`} />
                </div>
              )}
              <div className="exp-container">
                <div className="timeline-header">
                  <div className="exp-organization">
                    <div className="exp-organization-name">{experience.organization}</div>
                    <div className="exp-role">{experience.role}</div>
                  </div>
                  <div className="exp-period">
                    <div>{experience.period}</div>
                    <div className="exp-location">{experience.location}</div>
                  </div>
                </div>
                <ul className="exp-details">
                  {(experience.details || []).map((detail, detailIdx) => (
                    <li key={`${detailIdx}-${detail.label}`}>
                      <span><span className="exp-project-name">{detail.label}</span> {detail.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
