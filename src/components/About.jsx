import React from "react";
import { ArrowDownRight } from "lucide-react";
import "../css/About.css";
import { useSiteConfig } from "../siteConfig";
import useLanguage from "../hooks/useLanguage";

function renderSegment(segment, key) {
  let content = segment.text;
  if (segment.italic) content = <em>{content}</em>;
  if (segment.strong) content = <strong>{content}</strong>;
  if (segment.href) {
    const isHash = segment.href.startsWith("#");
    return (
      <a
        key={key}
        href={segment.href}
        {...(isHash ? {} : { target: "_blank", rel: "noreferrer" })}
      >
        {content}
      </a>
    );
  }
  return <React.Fragment key={key}>{content}</React.Fragment>;
}

export default function About({ ctaBar }) {
  const { about } = useSiteConfig();
  const { isZh, zh } = useLanguage();
  const status = isZh && zh.about?.status ? zh.about.status : about.status;
  const headline = isZh && Array.isArray(zh.about?.headline) && zh.about.headline.length
    ? zh.about.headline
    : about.headline;
  const pillars = isZh && Array.isArray(zh.about?.pillars) && zh.about.pillars.length
    ? zh.about.pillars
    : about.pillars;
  const paragraphs = isZh && Array.isArray(zh.about?.paragraphs) && zh.about.paragraphs.length
    ? zh.about.paragraphs
    : about.paragraphs;

  const handlePillarClick = (tag) => {
    window.dispatchEvent(new CustomEvent("filter-publications", { detail: tag }));
    const target = document.getElementById("publications");
    if (target) {
      const top = target.getBoundingClientRect().top + window.scrollY - 60;
      window.scrollTo({ top, behavior: "smooth" });
    }
  };

  return (
    <div className="about-thesis-block">
      {status && (
        <div className="about-meta-strip">
          <span className="about-status-pill">
            <span className="about-status-dot" aria-hidden="true" />
            <span>{status}</span>
          </span>
        </div>
      )}

      {Array.isArray(headline) && headline.length > 0 && (
        <h2 className="about-headline">
          {headline.map((segment, index) => renderSegment(segment, `headline-${index}`))}
        </h2>
      )}

      <div className="intro-text">
        {paragraphs.map((paragraph, paragraphIndex) => (
          <p key={paragraphIndex}>
            {paragraph.map((segment, segmentIndex) =>
              renderSegment(segment, `${paragraphIndex}-${segmentIndex}`)
            )}
          </p>
        ))}
      </div>

      {ctaBar}

      {Array.isArray(pillars) && pillars.length > 0 && (
        <div
          className="about-pillars"
          role="group"
          aria-label={isZh ? "研究方向筛选" : "Research focus areas"}
        >
          {pillars.map((pillar, index) => (
            <button
              key={`${pillar.tag}-${index}`}
              type="button"
              className="pillar-chip"
              onClick={() => handlePillarClick(pillar.tag)}
            >
              <span>{pillar.label}</span>
              <ArrowDownRight className="pillar-chip-icon" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
