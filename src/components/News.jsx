import React from "react";
import { ChevronRight } from "lucide-react";
import "../css/News.css";
import { useSiteConfig } from "../siteConfig";
import useLanguage from "../hooks/useLanguage";
import AppleCarousel from "./AppleCarousel";
import { handleInternalHashClick } from "../utils/internalNavigation";

function formatDateTimeAttr(dateStr) {
  if (typeof dateStr !== "string") return undefined;
  return /^\d{4}\.\d{2}(?:\.\d{2})?$/.test(dateStr)
    ? dateStr.replace(/\./g, "-")
    : undefined;
}

function NewsSegment({ segment }) {
  let content = segment.text;
  if (segment.italic) content = <em>{content}</em>;
  if (segment.href) {
    const isHash = segment.href.startsWith("#");
    return (
      <a
        className="news-ref"
        href={segment.href}
        {...(isHash
          ? { onClick: (event) => handleInternalHashClick(event, segment.href) }
          : { target: "_blank", rel: "noreferrer" })}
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
  const baseItems = Array.isArray(newsItems) ? newsItems : [];
  const items = isZh && Array.isArray(zh?.news) && zh.news.length === baseItems.length ? zh.news : baseItems;

  if (items.length === 0) return null;

  const isSingle = items.length === 1;

  return (
    <section className="News" id="news" aria-labelledby="news-heading">
      <div className="apple-stage">
        <div className="apple-chapter-head" data-reveal="">
          <h2 className="card-title" id="news-heading">
            {isZh ? (zh.ui?.sections?.news ?? "最新动态") : "News"}
          </h2>
          <a
            className="apple-chapter-link"
            href="#publications"
            onClick={(event) => handleInternalHashClick(event, "#publications")}
          >
            <span>{isZh ? "浏览发表论文" : "Explore research"}</span>
            <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
          </a>
        </div>
      </div>

      {isSingle ? (
        <div className="apple-stage">
          {(() => {
            const item = items[0];
            const segments = Array.isArray(item.segments) ? item.segments : [];
            const externalHref = segments.find((seg) => seg.href)?.href;
            const ctaHref = externalHref || "#publications";
            const isCtaHash = ctaHref.startsWith("#");
            return (
              <article
                className="news-single-banner"
                data-reveal=""
                style={{ "--reveal-delay": "65ms" }}
              >
                <time className="news-card-date" dateTime={formatDateTimeAttr(item.date)}>
                  {item.date}
                </time>
                <div className="news-card-copy">
                  {segments.map((segment, segIndex) => (
                    <NewsSegment segment={segment} key={`single-${item.date}-${segIndex}`} />
                  ))}
                </div>
                <a
                  className="news-card-link"
                  href={ctaHref}
                  {...(isCtaHash
                    ? { onClick: (event) => handleInternalHashClick(event, ctaHref) }
                    : { target: "_blank", rel: "noreferrer" })}
                >
                  <span>{externalHref ? (isZh ? "进一步了解" : "Learn more") : (isZh ? "查看代表性论文" : "Explore publications")}</span>
                  <ChevronRight size={15} strokeWidth={2.2} aria-hidden="true" />
                </a>
              </article>
            );
          })()}
        </div>
      ) : (
        <div className="news-carousel-reveal" data-reveal="plate" style={{ "--reveal-delay": "65ms" }}>
          <AppleCarousel
            className="news-carousel"
            ariaLabel={isZh ? "最新动态横向轮播" : "Research highlights carousel"}
          >
            {items.map((item, index) => {
              const isLatest = index === 0;
              const segments = Array.isArray(item.segments) ? item.segments : [];
              const externalHref = segments.find((seg) => seg.href)?.href;
              const ctaHref = externalHref || "#publications";
              const isCtaHash = ctaHref.startsWith("#");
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
                    {segments.map((segment, segIndex) => (
                      <NewsSegment segment={segment} key={`${item.date}-${index}-${segIndex}`} />
                    ))}
                  </div>

                  <div className="news-card-foot">
                    <a
                      className="news-card-link"
                      href={ctaHref}
                      {...(isCtaHash
                        ? { onClick: (event) => handleInternalHashClick(event, ctaHref) }
                        : { target: "_blank", rel: "noreferrer" })}
                    >
                      <span>
                        {externalHref
                          ? (isZh ? "进一步了解" : "Learn more")
                          : (isZh ? "查看相关论文" : "Explore publications")}
                      </span>
                      <ChevronRight size={14} strokeWidth={2.2} aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </AppleCarousel>
        </div>
      )}
    </section>
  );
}
