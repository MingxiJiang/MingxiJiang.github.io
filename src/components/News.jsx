import React from "react";
import { ChevronRight } from "lucide-react";
import "../css/News.css";
import { useSiteConfig } from "../siteConfig";
import useLanguage from "../hooks/useLanguage";
import AppleCarousel from "./AppleCarousel";

function NewsSegment({ segment }) {
  let content = segment.text;
  if (segment.italic) content = <em>{content}</em>;
  if (segment.href) {
    const isHash = segment.href.startsWith("#");
    return (
      <a
        className="news-ref"
        href={segment.href}
        {...(isHash ? {} : { target: "_blank", rel: "noreferrer" })}
      >
        {segment.strong ? <strong>{content}</strong> : content}
      </a>
    );
  }
  if (segment.strong) return <strong className="news-ref">{content}</strong>;
  return content;
}

export default function News() {
  const { newsItems } = useSiteConfig();
  const { isZh, zh } = useLanguage();
  const items = isZh && Array.isArray(zh.news) && zh.news.length === newsItems.length ? zh.news : newsItems;

  if (!items || items.length === 0) return null;

  const isSingle = items.length === 1;

  return (
    <section className="News" id="news" aria-labelledby="news-heading">
      <div className="apple-stage">
        <div className="apple-chapter-head">
          <h2 className="card-title" id="news-heading">
            {isZh ? zh.ui.sections.news : "Get the highlights."}
          </h2>
          <a className="apple-chapter-link" href="#publications">
            <span>{isZh ? "浏览发表论文" : "Explore research"}</span>
            <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
          </a>
        </div>
      </div>

      {isSingle ? (
        <div className="apple-stage">
          {(() => {
            const item = items[0];
            const externalHref = item.segments.find((seg) => seg.href)?.href;
            return (
              <article className="news-single-banner">
                <div className="news-single-main">
                  <span className="news-card-date is-latest">
                    {isZh ? `最新 · ${item.date}` : `Latest · ${item.date}`}
                  </span>
                  <div className="news-card-copy">
                    {item.segments.map((segment, segIndex) => (
                      <NewsSegment segment={segment} key={`single-${item.date}-${segIndex}`} />
                    ))}
                  </div>
                </div>
                <a
                  className="news-card-link"
                  href={externalHref || "#publications"}
                  {...(externalHref && !externalHref.startsWith("#") ? { target: "_blank", rel: "noreferrer" } : {})}
                >
                  <span>{externalHref ? (isZh ? "进一步了解" : "Learn more") : (isZh ? "查看代表性论文" : "Explore publications")}</span>
                  <ChevronRight size={15} strokeWidth={2.2} aria-hidden="true" />
                </a>
              </article>
            );
          })()}
        </div>
      ) : (
        <AppleCarousel
          className="news-carousel"
          ariaLabel={isZh ? "最新动态横向轮播" : "Research highlights carousel"}
        >
          {items.map((item, index) => {
            const isLatest = index === 0;
            const externalHref = item.segments.find((seg) => seg.href)?.href;
            return (
              <article
                className={`news-highlight-card apple-carousel-slide${isLatest ? " is-latest" : ""}`}
                key={`${item.date}-${index}`}
              >
                <div className="news-card-top">
                  <span className="news-card-date">
                    {isLatest
                      ? (isZh ? `最新 · ${item.date}` : `Latest · ${item.date}`)
                      : item.date}
                  </span>
                </div>

                <div className="news-card-copy">
                  {item.segments.map((segment, segIndex) => (
                    <NewsSegment segment={segment} key={`${item.date}-${index}-${segIndex}`} />
                  ))}
                </div>

                <div className="news-card-foot">
                  {externalHref ? (
                    <a
                      className="news-card-link"
                      href={externalHref}
                      {...(externalHref.startsWith("#") ? {} : { target: "_blank", rel: "noreferrer" })}
                    >
                      <span>{isZh ? "进一步了解" : "Learn more"}</span>
                      <ChevronRight size={14} strokeWidth={2.2} aria-hidden="true" />
                    </a>
                  ) : (
                    <a className="news-card-link" href="#publications">
                      <span>{isZh ? "查看相关论文" : "Explore publications"}</span>
                      <ChevronRight size={14} strokeWidth={2.2} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </AppleCarousel>
      )}
    </section>
  );
}
