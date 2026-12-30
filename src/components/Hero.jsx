import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import "../css/Hero.css";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { FaGoogleScholar } from "react-icons/fa6";
import { MdEmail } from "react-icons/md";
import { RiInstagramFill } from "react-icons/ri";
import { TbBrandOpenai } from "react-icons/tb";
import { Camera, Check, ChevronRight, Compass, Copy, FileText, Landmark, Layers, Mail, Sparkles } from "lucide-react";
import { useSiteConfig } from "../siteConfig";
import useLanguage from "../hooks/useLanguage";
import About from "./About";

const loadResumePreview = () => import("./ResumePreview");
const ResumePreview = lazy(loadResumePreview);

const descriptionIcons = {
  openai: TbBrandOpenai,
  sparkles: Sparkles,
  camera: Camera,
  layers: Layers,
  landmark: Landmark,
  compass: Compass,
};

const socialIcons = {
  email: MdEmail,
  github: FaGithub,
  scholar: FaGoogleScholar,
  linkedin: FaLinkedin,
  instagram: RiInstagramFill,
};

export default function Hero() {
  const { hero, about } = useSiteConfig();
  const [preview, setPreview] = useState(null);
  const [emailCopied, setEmailCopied] = useState(false);
  const copyTimerRef = useRef(null);
  const { isZh, zh } = useLanguage();

  const zhName = zh.hero?.name;
  const displayName = isZh && zhName ? zhName : hero.name;
  const secondaryName = zhName && zhName !== hero.name
    ? (isZh ? hero.name : zhName)
    : null;
  const displayTitle = isZh && zh.hero?.title ? zh.hero.title : hero.title;
  const displayAffiliation = isZh && zh.about?.affiliation ? zh.about.affiliation : about.affiliation;
  const displayDescriptions = isZh && Array.isArray(zh.hero?.descriptions) && zh.hero.descriptions.length === hero.descriptions.length
    ? zh.hero.descriptions
    : hero.descriptions;
  const quote = isZh && zh.about?.quote ? zh.about.quote : about.quote;

  const emailUrl = hero.socialLinks.find((item) => item.icon === "email")?.url;
  const emailAddress = emailUrl ? emailUrl.replace(/^mailto:/i, "").split("?")[0].trim() : "";
  const copiedLabel = isZh ? (zh.ui.actions?.emailCopied ?? "已复制") : "Copied";

  useEffect(() => () => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
  }, []);

  const handleCopyEmail = async () => {
    if (!emailAddress) return;
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(emailAddress);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = emailAddress;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        textarea.style.pointerEvents = "none";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setEmailCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setEmailCopied(false), 1600);
    }
  };

  const ctaBar = (
    <div className="iphone-cta-row">
      {hero.primaryLinks.map((link, index) => {
        const label = isZh ? (zh.hero?.primaryLinks?.[link.label] ?? link.label) : link.label;
        const isPrimary = index === 0;
        return (
          <a
            className={isPrimary ? "iphone-cta-primary" : "iphone-cta-chevron"}
            href={link.url}
            target="_blank"
            rel="noreferrer"
            key={link.label}
            aria-haspopup={link.preview === "pdf" ? "dialog" : undefined}
            onPointerEnter={() => { if (link.preview === "pdf") void loadResumePreview(); }}
            onFocus={() => { if (link.preview === "pdf") void loadResumePreview(); }}
            onClick={(event) => {
              if (link.preview === "pdf" && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
                event.preventDefault();
                setPreview(link);
              }
            }}
          >
            {isPrimary && link.preview === "pdf" && <FileText size={15} strokeWidth={1.85} aria-hidden="true" />}
            {isPrimary && link.preview !== "pdf" && /scholar/i.test(link.label) && <FaGoogleScholar size={14} aria-hidden="true" />}
            <span>{label}</span>
            {!isPrimary && <ChevronRight className="cta-chevron-icon" size={16} strokeWidth={2.2} aria-hidden="true" />}
          </a>
        );
      })}
      {emailAddress && (
        <button
          type="button"
          className={`email-copy-pill${emailCopied ? " is-copied" : ""}`}
          onClick={handleCopyEmail}
          aria-label={
            emailCopied
              ? copiedLabel
              : (isZh ? `复制邮箱 ${emailAddress}` : `Copy email address ${emailAddress}`)
          }
          title={isZh ? "点击复制邮箱" : "Click to copy email"}
        >
          <Mail className="email-pill-icon" aria-hidden="true" />
          <span className="email-pill-text">
            {emailCopied ? copiedLabel : emailAddress}
          </span>
          <span className="email-pill-action" aria-hidden="true">
            {emailCopied ? <Check /> : <Copy />}
          </span>
        </button>
      )}
    </div>
  );

  return (
    <section className="iphone-opening" id="about" aria-labelledby="hero-display-name">
      <div className="iphone-stage-header">
        <div className="iphone-title-col">
          <h1 className="iphone-hero-title" id="hero-display-name">{displayName}</h1>
          {secondaryName && (
            <span className="iphone-hero-alt" lang={isZh ? "en" : "zh-CN"}>
              {secondaryName}
            </span>
          )}
        </div>
        <div className="iphone-tagline-col">
          <div className="iphone-hero-tagline">{displayTitle}</div>
          {displayAffiliation && (
            <div className="iphone-hero-affiliation">{displayAffiliation}</div>
          )}
        </div>
      </div>

      <div className="iphone-hero-billboard">
        <div className="hero-billboard-copy">
          <About ctaBar={ctaBar} />
        </div>

        <aside className="hero-billboard-stage" aria-label={isZh ? "学者肖像与联系信息" : "Portrait and profile highlights"}>
          <div className="profile-frame">
            <img
              src={hero.profileImage}
              alt={displayName}
              className="profile-pic"
              draggable={false}
              fetchPriority="high"
            />
          </div>

          <div className="hero-spec-card">
            <div className="meta-description">
              {displayDescriptions.map((item) => {
                const Icon = descriptionIcons[item.icon];
                return (
                  <div className="meta-description-row" key={item.text}>
                    {Icon && <Icon aria-hidden="true" />}
                    <span>{item.text}</span>
                  </div>
                );
              })}
            </div>

            <div className="hero-spec-footer">
              <div className="contact-small">
                {hero.socialLinks.map((item) => {
                  const Icon = socialIcons[item.icon];
                  return (
                    <a
                      key={item.label}
                      aria-label={item.label}
                      title={item.label}
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="icon-link"
                    >
                      {Icon && <Icon />}
                    </a>
                  );
                })}
              </div>
              <div className="small-text">
                {isZh ? zh.ui.actions.lastUpdated : "Updated"} · {import.meta.env.VITE_BUILD_DATE}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {quote?.text && (
        <aside className="iphone-quote-strip" aria-label={isZh ? "学术格言" : "Epigraph"}>
          <blockquote>
            <p>“{quote.text}”</p>
            {quote.author && <footer>— {quote.author}</footer>}
          </blockquote>
        </aside>
      )}

      {preview && (
        <Suspense fallback={null}>
          <ResumePreview url={preview.url} name={displayName} onClose={() => setPreview(null)} />
        </Suspense>
      )}
    </section>
  );
}
