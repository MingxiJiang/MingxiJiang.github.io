import React from "react";
import "../css/About.css";
import { useSiteConfig } from "../siteConfig";
import useLanguage from "../hooks/useLanguage";
import { handleInternalHashClick } from "../utils/internalNavigation";

function renderRichSegment(segment, key) {
  let content = segment.text;
  if (segment.italic) content = <em>{content}</em>;
  if (segment.strong) content = <strong>{content}</strong>;
  if (segment.href) {
    const isHash = segment.href.startsWith("#");
    return (
      <a
        key={key}
        href={segment.href}
        {...(isHash
          ? { onClick: (event) => handleInternalHashClick(event, segment.href) }
          : { target: "_blank", rel: "noreferrer" })}
      >
        {content}
      </a>
    );
  }
  return <React.Fragment key={key}>{content}</React.Fragment>;
}

export default function About() {
  const { about } = useSiteConfig();
  const { isZh, zh } = useLanguage();

  const pillars = isZh && Array.isArray(zh?.about?.pillars) && zh.about.pillars.length
    ? zh.about.pillars
    : (Array.isArray(about?.pillars) ? about.pillars : []);
  const paragraphs = isZh && Array.isArray(zh?.about?.paragraphs) && zh.about.paragraphs.length
    ? zh.about.paragraphs
    : (Array.isArray(about?.paragraphs) ? about.paragraphs : []);
  const quote = isZh && zh?.about?.quote?.text ? zh.about.quote : about?.quote;

  return (
    <div className="dayos-curtain-opening">
      {pillars.length > 0 && (
        <div
          className="dayos-pillars-trio"
          role="list"
          aria-label={isZh ? "核心研究方向" : "Core research focus areas"}
        >
          {pillars.map((pillar, index) => (
            <div
              key={`${pillar.tag}-${index}`}
              className="dayos-pillar-col"
              role="listitem"
              data-reveal=""
              style={{ "--reveal-delay": `${index * 65}ms` }}
            >
              <span className="dayos-pillar-index">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2 className="dayos-pillar-title">{pillar.label}</h2>
            </div>
          ))}
        </div>
      )}

      <div className="dayos-bio-layout">
        <div className="dayos-bio-aside" data-reveal="">
          <h2 className="card-title">{isZh ? "关于我" : "About"}</h2>

          {quote?.text && (
            <aside className="dayos-epigraph" aria-label={isZh ? "学术格言" : "Epigraph"}>
              <blockquote>
                <p>“{quote.text}”</p>
                {quote.author && <footer>— {quote.author}</footer>}
              </blockquote>
            </aside>
          )}
        </div>

        <div
          className="dayos-bio-main intro-text"
          data-reveal=""
          style={{ "--reveal-delay": "65ms" }}
        >
          {paragraphs.map((paragraph, paragraphIndex) => (
            <p key={paragraphIndex}>
              {paragraph.map((segment, segmentIndex) =>
                renderRichSegment(segment, `${paragraphIndex}-${segmentIndex}`)
              )}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
