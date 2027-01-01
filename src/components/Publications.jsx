import React, { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Award, Check, Code2, Copy, ExternalLink, FileText, Sparkles } from "lucide-react";
import "../css/Publications.css";
import { useSiteConfig } from "../siteConfig";
import { fetchScholarCitations, resolveCitationCount } from "../utils/scholarCitations";
import useLanguage from "../hooks/useLanguage";

const loadPublicationPreview = () => import("./PublicationPreview");
const PublicationPreview = lazy(loadPublicationPreview);

function copyText(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const input = document.createElement("textarea");
  input.value = text;
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  input.select();
  document.execCommand("copy");
  input.remove();
  return Promise.resolve();
}

export default function Publications() {
  const { publications, about } = useSiteConfig();
  const [activeTopic, setActiveTopic] = useState("all");
  const [copiedPaper, setCopiedPaper] = useState("");
  const [citationMap, setCitationMap] = useState({});
  const [abstractPaper, setAbstractPaper] = useState(null);
  const { isZh, zh } = useLanguage();

  useEffect(() => {
    let active = true;
    fetchScholarCitations().then((citations) => {
      if (active) setCitationMap(citations);
    });
    return () => { active = false; };
  }, []);

  const topicFilters = useMemo(() => {
    const filters = [{ key: "all", label: "All", zhLabel: zh.ui?.publications?.filters?.all ?? "全部" }];
    const seen = new Set(["all"]);
    const enPillars = Array.isArray(about?.pillars) ? about.pillars : [];
    const zhPillars = Array.isArray(zh.about?.pillars) ? zh.about.pillars : [];

    enPillars.forEach((pillar, idx) => {
      if (!pillar?.tag || seen.has(pillar.tag)) return;
      seen.add(pillar.tag);
      const zhMatch = zhPillars.find((item) => item?.tag === pillar.tag) || zhPillars[idx];
      filters.push({
        key: pillar.tag,
        label: pillar.label || pillar.tag,
        zhLabel: zhMatch?.label || zh.ui?.publications?.filters?.[pillar.tag] || pillar.label || pillar.tag,
      });
    });

    if (filters.length === 1) {
      for (const paper of publications) {
        for (const tag of paper.tags || []) {
          if (seen.has(tag) || filters.length >= 5) continue;
          seen.add(tag);
          filters.push({
            key: tag,
            label: tag,
            zhLabel: zh.ui?.publications?.filters?.[tag] || tag,
          });
        }
      }
    }

    return filters;
  }, [about?.pillars, publications, zh]);

  useEffect(() => {
    const handleFilterPublications = (event) => {
      const nextTopic = typeof event?.detail === "string"
        ? event.detail
        : event?.detail?.tag;
      if (!nextTopic || publications.length <= 1) return;
      const hasMatchingPaper = publications.some((paper) => paper.tags?.includes(nextTopic));
      if (nextTopic === "all" || hasMatchingPaper) {
        setActiveTopic(nextTopic);
      }
    };
    window.addEventListener("filter-publications", handleFilterPublications);
    return () => window.removeEventListener("filter-publications", handleFilterPublications);
  }, [publications]);

  const filterCounts = useMemo(() => {
    const counts = { all: publications.length };
    for (const filter of topicFilters) {
      if (filter.key === "all") continue;
      counts[filter.key] = publications.filter((paper) => paper.tags?.includes(filter.key)).length;
    }
    return counts;
  }, [publications, topicFilters]);

  const visibleFilters = useMemo(
    () => topicFilters.filter((filter) => filter.key === "all" || (filterCounts[filter.key] ?? 0) > 0),
    [topicFilters, filterCounts],
  );

  const filteredPublications = useMemo(() => {
    if (activeTopic === "all") return publications;
    return publications.filter((paper) => paper.tags?.includes(activeTopic));
  }, [activeTopic, publications]);

  const copyCitation = (paper) => {
    copyText(paper.citation).then(() => {
      setCopiedPaper(paper.id);
      window.setTimeout(() => setCopiedPaper((current) => (current === paper.id ? "" : current)), 1400);
    }).catch(() => {});
  };

  const previewLabel = isZh ? (zh.ui?.actions?.preview ?? "论文速览") : "Preview";
  const paperLabel = isZh ? (zh.ui?.actions?.paper ?? "论文 PDF") : "Paper";
  const codeLabel = isZh ? (zh.ui?.actions?.code ?? "代码") : "Code";
  const projectLabel = isZh ? (zh.ui?.actions?.project ?? "项目页") : "Project";
  const citeLabel = isZh ? (zh.ui?.actions?.cite ?? "引用") : "Cite";
  const copiedLabel = isZh ? (zh.ui?.actions?.copied ?? "已复制") : "Copied";

  return (
    <section id="publications">
      <div className="publications-header">
        <h2 className="card-title">{isZh ? (zh.ui?.sections?.publications ?? "发表论文") : "Publications"}</h2>
        {publications.length > 1 && visibleFilters.length > 1 && (
          <div
            className="pub-filter-bar"
            role="group"
            aria-label={isZh ? "按研究方向筛选论文" : "Filter publications by research topic"}
          >
            {visibleFilters.map((filter) => {
              const isActive = activeTopic === filter.key;
              const label = isZh ? filter.zhLabel : filter.label;
              const count = filterCounts[filter.key] ?? 0;
              return (
                <button
                  key={filter.key}
                  type="button"
                  className={`pub-filter-pill${isActive ? " is-active" : ""}`}
                  aria-pressed={isActive}
                  onClick={() => setActiveTopic(filter.key)}
                >
                  <span>{label}</span>
                  <span className="pub-filter-count">({count})</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="publications-list">
        {filteredPublications.map((paper) => {
          const citationCount = resolveCitationCount(paper.title, citationMap);
          const zhPub = zh.publications?.[paper.id];
          const isPlaceholderMatch = Boolean(zhPub?.enSourceTitle && paper.title === zhPub.enSourceTitle);
          const displayTitle = isZh && isPlaceholderMatch && zhPub?.title ? zhPub.title : paper.title;
          const displayVenue = isZh && zhPub?.enSourceVenue && paper.venue === zhPub.enSourceVenue && zhPub?.venue
            ? zhPub.venue
            : paper.venue;
          const displayAuthors = isZh && isPlaceholderMatch && Array.isArray(zhPub?.authors)
            ? zhPub.authors
            : paper.authors;
          const displayTags = isZh
            ? (isPlaceholderMatch && Array.isArray(zhPub?.tags)
              ? zhPub.tags
              : (paper.tags || []).map((tag) => zh.ui?.publications?.filters?.[tag] || tag))
            : paper.tags;
          const summary = isZh && zhPub?.summary ? zhPub.summary : paper.summary;
          const isArxivAbs = /^https?:\/\/(?:www\.)?arxiv\.org\/abs\//i.test(paper.link || "");
          const authorTagLabel = isZh && paper.authorTag?.label === "First Author"
            ? "第一作者"
            : isZh && paper.authorTag?.label === "Co-First Author"
              ? "共同一作"
              : paper.authorTag?.label;
          const isBibtex = Boolean(paper.citation?.trim().startsWith("@"));

          return (
            <article className="publication-card" id={paper.id} key={paper.id} data-reveal="">
              <div className="publication-content">
                <div className="publication-venue">
                  <span className={`venue-tag ${paper.venueType}`}>{displayVenue}</span>
                  {paper.ccf && <span className="venue-tag ccf">{paper.ccf}</span>}
                  {paper.authorTag && (
                    <span className={`publication-author-tag is-${paper.authorTag.type}`}>
                      <Award size={12} aria-hidden="true" />
                      {authorTagLabel}
                    </span>
                  )}
                </div>

                <h3 className="publication-title">
                  {paper.abstract ? (
                    <button
                      className="publication-abstract-trigger"
                      type="button"
                      aria-haspopup="dialog"
                      aria-label={`Preview paper: ${displayTitle}`}
                      onPointerEnter={() => { void loadPublicationPreview(); }}
                      onFocus={() => { void loadPublicationPreview(); }}
                      onClick={() => setAbstractPaper(paper)}
                    >
                      {displayTitle}
                    </button>
                  ) : displayTitle}
                </h3>

                <div className="publication-author-row">
                  <div className="publication-authors">
                    {displayAuthors.map((author, index) => (
                      author.strong
                        ? <strong key={index}>{author.text}</strong>
                        : <React.Fragment key={index}>{author.text}</React.Fragment>
                    ))}
                  </div>
                  {Number.isFinite(citationCount) && citationCount > 0 && (
                    <div className="publication-author-tags">
                      <span className="publication-author-tag is-citation">
                        {isZh ? `${zh.ui?.actions?.citedBy ?? "引用数"} ${citationCount}` : `Cited by ${citationCount}`}
                      </span>
                    </div>
                  )}
                </div>

                {summary && <p className="publication-summary">{summary}</p>}

                <div className="publication-tags">
                  {displayTags.map((tag, tagIdx) => {
                    const canonicalTag = paper.tags?.[tagIdx] ?? tag;
                    return (
                      <span
                        className={`tag-item-show${activeTopic !== "all" && canonicalTag === activeTopic ? " is-matched" : ""}`}
                        key={`${canonicalTag}-${tagIdx}`}
                      >
                        {tag}
                      </span>
                    );
                  })}
                </div>

                <div className="publication-links">
                  {paper.abstract && (
                    <button
                      className="publication-preview-btn"
                      type="button"
                      aria-haspopup="dialog"
                      onPointerEnter={() => { void loadPublicationPreview(); }}
                      onFocus={() => { void loadPublicationPreview(); }}
                      onClick={() => setAbstractPaper(paper)}
                    >
                      <Sparkles aria-hidden="true" />
                      {previewLabel}
                    </button>
                  )}
                  <a href={paper.link} target="_blank" rel="noreferrer">
                    <FileText aria-hidden="true" />
                    {isArxivAbs ? "arXiv" : paperLabel}
                  </a>
                  {paper.pdfUrl && paper.pdfUrl !== paper.link && (
                    <a href={paper.pdfUrl} target="_blank" rel="noreferrer">
                      <FileText aria-hidden="true" />
                      PDF
                    </a>
                  )}
                  {paper.code && (
                    <a href={paper.code} target="_blank" rel="noreferrer">
                      <Code2 aria-hidden="true" />
                      {codeLabel}
                    </a>
                  )}
                  {paper.project && (
                    <a href={paper.project} target="_blank" rel="noreferrer">
                      <ExternalLink aria-hidden="true" />
                      {projectLabel}
                    </a>
                  )}
                  <button
                    className={`publication-cite${copiedPaper === paper.id ? " is-copied" : ""}`}
                    type="button"
                    onClick={(event) => copyCitation(paper, event)}
                  >
                    {copiedPaper === paper.id ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                    {copiedPaper === paper.id ? copiedLabel : citeLabel}
                  </button>
                  <span className={`publication-citation-preview${isBibtex ? " is-bibtex" : ""}`}>{paper.citation}</span>
                </div>
              </div>

              <figure className="publication-plate">
                {paper.abstract ? (
                  <button
                    className="publication-figure-frame is-interactive"
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={isZh ? `速览论文图解：${displayTitle}` : `Preview paper figure: ${displayTitle}`}
                    onPointerEnter={() => { void loadPublicationPreview(); }}
                    onFocus={() => { void loadPublicationPreview(); }}
                    onClick={() => setAbstractPaper(paper)}
                  >
                    <img className="publication-image" src={paper.image} alt="" loading="lazy" decoding="async" />
                  </button>
                ) : (
                  <div className="publication-figure-frame">
                    <img className="publication-image" src={paper.image} alt="" loading="lazy" decoding="async" />
                  </div>
                )}
                <figcaption className="publication-plate-caption">
                  <span>{displayVenue}</span>
                  {paper.abstract && (
                    <span className="publication-plate-hint">
                      {isZh ? "点击查看方法与实验对比 ↗" : "Click to inspect method & results ↗"}
                    </span>
                  )}
                </figcaption>
              </figure>
            </article>
          );
        })}
      </div>

      {abstractPaper && (
        <Suspense fallback={null}>
          <PublicationPreview
            paper={publications.find((item) => item.id === abstractPaper.id) || abstractPaper}
            papers={publications}
            onChange={setAbstractPaper}
            onClose={() => setAbstractPaper(null)}
            onCopy={copyCitation}
            copied={copiedPaper}
          />
        </Suspense>
      )}
    </section>
  );
}
