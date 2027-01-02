import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Camera,
  ChevronRight,
  Coffee,
  Compass,
  Feather,
  MapPin,
  Pin,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { useSiteConfig } from "../siteConfig";
import useLanguage from "../hooks/useLanguage";
import { useModalDialog } from "../hooks/useModalDialog";
import AppleCarousel from "./AppleCarousel";
import "../css/LifeJournal.css";

const categoryIcons = {
  all: Sparkles,
  photography: Camera,
  travel: Compass,
  daily: Coffee,
  notes: Feather,
};

function resolvePostText(post, isZh) {
  return isZh ? (post.textZh || post.text) : (post.text || post.textZh);
}

function resolvePostTitle(post, isZh) {
  return isZh ? (post.titleZh || post.title) : (post.title || post.titleZh);
}

function resolvePostLocation(post, isZh) {
  return isZh ? (post.locationZh || post.location) : (post.location || post.locationZh);
}

function sortPosts(posts) {
  return [...(posts || [])].sort((a, b) => {
    if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
    return 0;
  });
}

function LifeLightbox({ lightbox, onClose, onNavigate, isZh }) {
  const dialogRef = useRef(null);
  useModalDialog(dialogRef);

  const { images, index, title, caption, date, location } = lightbox;
  const imageCount = images.length;

  useEffect(() => {
    if (imageCount <= 1) return undefined;
    const onKeyDown = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        onNavigate(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onNavigate(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [imageCount, onNavigate]);

  const currentSrc = images[index];

  return (
    <dialog
      ref={dialogRef}
      className="life-lightbox"
      aria-label={title || (isZh ? "照片大图预览" : "Photo viewer")}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="life-lightbox-frame">
        <div className="life-lightbox-toolbar">
          <div className="life-lightbox-meta">
            <span className="life-lightbox-date">{date}</span>
            {location && (
              <span className="life-lightbox-location">
                <MapPin size={13} strokeWidth={1.75} aria-hidden="true" />
                {location}
              </span>
            )}
          </div>
          <div className="life-lightbox-actions">
            {images.length > 1 && (
              <span className="life-lightbox-counter">
                {index + 1} / {images.length}
              </span>
            )}
            <button
              type="button"
              className="life-lightbox-close"
              onClick={onClose}
              aria-label={isZh ? "关闭预览" : "Close preview"}
            >
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="life-lightbox-stage">
          {images.length > 1 && (
            <button
              type="button"
              className="life-lightbox-nav is-prev"
              onClick={() => onNavigate(-1)}
              aria-label={isZh ? "上一张" : "Previous photo"}
            >
              <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
          <img
            className="life-lightbox-img"
            src={currentSrc}
            alt={title || caption || ""}
          />
          {images.length > 1 && (
            <button
              type="button"
              className="life-lightbox-nav is-next"
              onClick={() => onNavigate(1)}
              aria-label={isZh ? "下一张" : "Next photo"}
            >
              <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>

        {(title || caption) && (
          <div className="life-lightbox-caption">
            {title && <h3>{title}</h3>}
            {caption && <p>{caption}</p>}
          </div>
        )}
      </div>
    </dialog>
  );
}

export default function LifeJournal({ onOpenStudioPost, onBackToAcademic }) {
  const { life } = useSiteConfig();
  const { isZh, zh } = useLanguage();
  const [activeCategory, setActiveCategory] = useState("all");
  const [lightbox, setLightbox] = useState(null);

  const categories = useMemo(() => life?.categories || [], [life]);
  const sortedPosts = useMemo(() => sortPosts(life?.posts || []), [life]);

  const categoryCounts = useMemo(() => {
    const counts = { all: sortedPosts.length };
    for (const post of sortedPosts) {
      counts[post.category] = (counts[post.category] || 0) + 1;
    }
    return counts;
  }, [sortedPosts]);

  const visiblePosts = useMemo(() => {
    if (activeCategory === "all") return sortedPosts;
    return sortedPosts.filter((post) => post.category === activeCategory);
  }, [sortedPosts, activeCategory]);

  const categoryLabelMap = useMemo(() => {
    const map = {};
    for (const cat of categories) {
      map[cat.id] = isZh ? (cat.labelZh || cat.label) : cat.label;
    }
    return map;
  }, [categories, isZh]);

  const heading = isZh ? (life?.titleZh || zh.ui?.sections?.life || life?.title) : (life?.title || "Life & Field Notes");
  const subtitle = isZh ? (life?.subtitleZh || life?.subtitle) : (life?.subtitle || life?.subtitleZh);
  const postLabel = isZh ? (zh.ui?.actions?.postMoment || "发日常") : "Post Moment";
  const backLabel = isZh ? (zh.ui?.actions?.backToAcademic || "返回学术主页") : "Academic Monograph";

  const handleNavigateLightbox = useCallback((delta) => {
    setLightbox((current) => {
      if (!current || current.images.length <= 1) return current;
      const nextIndex = (current.index + delta + current.images.length) % current.images.length;
      return { ...current, index: nextIndex };
    });
  }, []);

  const handleCloseLightbox = useCallback(() => {
    setLightbox(null);
  }, []);

  return (
    <section className="life-journal" id="life" aria-labelledby="life-journal-heading">
      <div className="life-masthead">
        <div className="life-masthead-top">
          {onBackToAcademic && (
            <button
              type="button"
              className="life-back-link"
              onClick={onBackToAcademic}
            >
              <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{backLabel}</span>
            </button>
          )}
          {onOpenStudioPost && (
            <button
              type="button"
              className="life-compose-btn"
              onClick={onOpenStudioPost}
            >
              <Plus size={14} strokeWidth={1.9} aria-hidden="true" />
              <span>{postLabel}</span>
            </button>
          )}
        </div>

        <h1 className="life-heading" id="life-journal-heading">{heading}</h1>
        {subtitle && <p className="life-subtitle">{subtitle}</p>}

        <div
          className="life-filter-bar"
          role="group"
          aria-label={isZh ? "按分类筛选生活随记" : "Filter life notes by category"}
        >
          {categories.map((category) => {
            const count = categoryCounts[category.id] || 0;
            if (category.id !== "all" && count === 0) return null;
            const Icon = categoryIcons[category.id] || Feather;
            const isActive = activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                className={`life-filter-pill${isActive ? " is-active" : ""}`}
                aria-pressed={isActive}
                onClick={() => setActiveCategory(category.id)}
              >
                <Icon size={13} strokeWidth={1.75} aria-hidden="true" />
                <span>{isZh ? (category.labelZh || category.label) : category.label}</span>
                <span className="life-filter-count">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {visiblePosts.length === 0 ? (
        <div className="life-empty-state">
          <p>{isZh ? "这个分类还没有内容，点击右上角「发日常」记录第一条吧。" : "No moments in this category yet."}</p>
        </div>
      ) : (
        <div className="life-stream">
          {visiblePosts.map((post) => {
            const images = post.resolvedImages || [];
            const title = resolvePostTitle(post, isZh);
            const text = resolvePostText(post, isZh);
            const location = resolvePostLocation(post, isZh);
            const catLabel = categoryLabelMap[post.category] || post.category;
            const CatIcon = categoryIcons[post.category] || Feather;
            const isTextOnly = images.length === 0;

            return (
              <article
                className={`life-entry${isTextOnly ? " is-text-only" : ""}${post.pinned ? " is-pinned" : ""}`}
                key={post.id}
              >
                <div className="life-entry-meta">
                  <div className="life-entry-meta-left">
                    <time className="life-entry-date">{post.date}</time>
                    <span className="life-entry-category">
                      <CatIcon size={12} strokeWidth={1.75} aria-hidden="true" />
                      <span>{catLabel}</span>
                    </span>
                    {post.pinned && (
                      <span className="life-entry-pin">
                        <Pin size={11} strokeWidth={1.9} aria-hidden="true" />
                        <span>{isZh ? "置顶" : "Pinned"}</span>
                      </span>
                    )}
                  </div>
                  <div className="life-entry-meta-right">
                    {location && (
                      <span className="life-entry-location">
                        <MapPin size={12} strokeWidth={1.75} aria-hidden="true" />
                        <span>{location}</span>
                      </span>
                    )}
                    {post.mood && <span className="life-entry-mood">{post.mood}</span>}
                  </div>
                </div>

                {title && <h2 className="life-entry-title">{title}</h2>}
                <p className="life-entry-text">{text}</p>

                {images.length > 0 && (
                  <div className={`life-photo-grid count-${Math.min(images.length, 4)}`}>
                    {images.slice(0, 4).map((src, imgIndex) => (
                      <button
                        key={`${post.id}-img-${imgIndex}`}
                        type="button"
                        className="life-photo-trigger"
                        aria-label={isZh ? `查看大图：${title || text.slice(0, 24)}` : `Inspect photo: ${title || text.slice(0, 24)}`}
                        onClick={() => setLightbox({
                          images,
                          index: imgIndex,
                          title,
                          caption: text,
                          date: post.date,
                          location,
                        })}
                      >
                        <img
                          className="life-photo-img"
                          src={src}
                          alt={title || ""}
                          loading="lazy"
                          decoding="async"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {lightbox && (
        <LifeLightbox
          lightbox={lightbox}
          isZh={isZh}
          onClose={handleCloseLightbox}
          onNavigate={handleNavigateLightbox}
        />
      )}
    </section>
  );
}

export function LifeHomeStrip({ onOpenLifeView, onOpenStudioPost }) {
  const { life } = useSiteConfig();
  const { isZh, zh } = useLanguage();

  if (!life?.enabled || !life?.showOnAcademicHome || !Array.isArray(life.posts) || life.posts.length === 0) {
    return null;
  }

  const previewCount = Math.max(1, Math.min(6, Number(life.homePreviewCount) || 4));
  const previewPosts = sortPosts(life.posts).slice(0, previewCount);

  const heading = isZh ? (zh.ui?.sections?.beyondResearch || "科研之外 · 生活随记") : "Beyond Research";
  const browseLabel = isZh ? (zh.ui?.actions?.browseAllMoments || "查看全部生活随记") : "Browse all moments";
  const postLabel = isZh ? (zh.ui?.actions?.postMoment || "发日常") : "Post";

  return (
    <section className="life-home-strip" id="beyond-research" aria-labelledby="life-home-heading">
      <div className="apple-stage">
        <div className="life-home-header" data-reveal="">
          <h2 className="card-title" id="life-home-heading">{heading}</h2>
          <div className="life-home-actions">
            {onOpenStudioPost && (
              <button
                type="button"
                className="life-home-compose"
                onClick={onOpenStudioPost}
              >
                <Plus size={13} strokeWidth={1.85} aria-hidden="true" />
                <span>{postLabel}</span>
              </button>
            )}
            <button
              type="button"
              className="life-home-browse"
              onClick={onOpenLifeView}
            >
              <span>{browseLabel}</span>
              <ChevronRight size={15} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="life-carousel-reveal" data-reveal="plate" style={{ "--reveal-delay": "65ms" }}>
        <AppleCarousel
          className="life-carousel"
          ariaLabel={isZh ? "科研之外生活随记横向画廊" : "Beyond research photo and notes gallery"}
        >
          {previewPosts.map((post) => {
            const thumb = post.resolvedImages?.[0];
            const title = resolvePostTitle(post, isZh);
            const text = resolvePostText(post, isZh);
            const location = resolvePostLocation(post, isZh);
            const isPhoto = Boolean(thumb);

            return (
              <button
                key={post.id}
                type="button"
                className={`life-carousel-card apple-carousel-slide${isPhoto ? " is-photo" : " is-note"}`}
                onClick={onOpenLifeView}
              >
                {isPhoto && (
                  <>
                    <img
                      className="life-carousel-bg"
                      src={thumb}
                      alt={title || ""}
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="life-carousel-scrim" aria-hidden="true" />
                  </>
                )}

                <div className="life-carousel-top">
                  <span className="life-carousel-pill">
                    <time>{post.date}</time>
                    {location && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="life-carousel-loc">
                          <MapPin size={11} strokeWidth={1.8} aria-hidden="true" />
                          <span>{location}</span>
                        </span>
                      </>
                    )}
                  </span>
                  <span className="life-carousel-corner" aria-hidden="true">
                    <ArrowUpRight size={15} strokeWidth={2} />
                  </span>
                </div>

                <div className="life-carousel-body">
                  {title && <h3 className="life-carousel-title">{title}</h3>}
                  <p className="life-carousel-excerpt">{text}</p>
                  {!isPhoto && (
                    <span className="life-carousel-read">
                      <span>{isZh ? "阅读随记" : "Read note"}</span>
                      <ChevronRight size={14} strokeWidth={2.2} aria-hidden="true" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </AppleCarousel>
      </div>
    </section>
  );
}
