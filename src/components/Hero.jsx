import { lazy, Suspense, useEffect, useRef, useState } from "react";
import "../css/Hero.css";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { FaGoogleScholar } from "react-icons/fa6";
import { MdEmail } from "react-icons/md";
import { RiInstagramFill } from "react-icons/ri";
import { TbBrandOpenai } from "react-icons/tb";
import {
  ArrowUpRight,
  Camera,
  Check,
  Compass,
  Copy,
  FileText,
  Landmark,
  Layers,
  Mail,
  Sparkles,
} from "lucide-react";
import { useSiteConfig } from "../siteConfig";
import useLanguage from "../hooks/useLanguage";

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

  const heroDescriptions = Array.isArray(hero?.descriptions) ? hero.descriptions : [];
  const heroPrimaryLinks = Array.isArray(hero?.primaryLinks) ? hero.primaryLinks : [];
  const heroSocialLinks = Array.isArray(hero?.socialLinks) ? hero.socialLinks : [];

  const zhName = zh?.hero?.name;
  const displayName = isZh && zhName ? zhName : hero.name;
  const displayTitle = isZh && zh?.hero?.title ? zh.hero.title : hero.title;
  const displayAffiliation = isZh && zh?.about?.affiliation ? zh.about.affiliation : about.affiliation;
  const displayStatus = isZh && zh?.about?.status ? zh.about.status : about.status;
  const displayHeadline = isZh && Array.isArray(zh?.about?.headline) && zh.about.headline.length
    ? zh.about.headline
    : about.headline;
  const displayDescriptions = isZh && Array.isArray(zh?.hero?.descriptions) && zh.hero.descriptions.length === heroDescriptions.length
    ? zh.hero.descriptions
    : heroDescriptions;

  const roleLine = [displayTitle, displayAffiliation].filter(Boolean).join(" · ");
  const headlineText = Array.isArray(displayHeadline)
    ? displayHeadline.map((segment) => segment.text).join("").trim()
    : "";

  const emailUrl = heroSocialLinks.find((item) => item.icon === "email")?.url;
  const emailAddress = emailUrl ? emailUrl.replace(/^mailto:/i, "").split("?")[0].trim() : "";
  const copiedLabel = isZh ? (zh?.ui?.actions?.emailCopied ?? "已复制") : "Copied";
  const buildDate = import.meta.env.VITE_BUILD_DATE;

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
        copied = document.execCommand("copy");
        document.body.removeChild(textarea);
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

  return (
    <section className="dayos-open-hero" id="about" aria-labelledby="hero-display-name">
      <div className="dayos-hero-copy">
        {displayStatus && (
          <div className="dayos-hero-meta">
            <span className="about-status-pill">
              <span className="about-status-dot" aria-hidden="true" />
              <span>{displayStatus}</span>
            </span>
          </div>
        )}

        <div className="hero-identity-block">
          <h1 className="iphone-hero-title" id="hero-display-name">
            {displayName}
          </h1>
          {isZh && zhName && (
            <span className="hero-en-subname" lang="en">
              {hero.name}
            </span>
          )}
        </div>

        {roleLine && (
          <p className="dayos-hero-role-line">{roleLine}</p>
        )}

        {headlineText && (
          <p className="dayos-hero-motto">{headlineText}</p>
        )}

        <div className="iphone-cta-row">
          {heroPrimaryLinks.map((link, index) => {
            const label = isZh ? (zh?.hero?.primaryLinks?.[link.label] ?? link.label) : link.label;
            const isPrimary = index === 0;
            const openInNewTab = Boolean(link.url) && !/^(mailto:|#)/i.test(link.url);
            return (
              <a
                className={isPrimary ? "iphone-cta-primary" : "iphone-cta-chevron"}
                href={link.url}
                target={openInNewTab ? "_blank" : undefined}
                rel={openInNewTab ? "noreferrer" : undefined}
                key={`${link.label}-${index}`}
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
                {isPrimary && link.preview === "pdf" && <FileText size={16} strokeWidth={1.85} aria-hidden="true" />}
                {isPrimary && link.preview !== "pdf" && /scholar/i.test(link.label) && <FaGoogleScholar size={15} aria-hidden="true" />}
                <span>{label}</span>
                <ArrowUpRight className="cta-chevron-icon" size={16} strokeWidth={2} aria-hidden="true" />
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
              <span className="email-pill-label-stack">
                <span className="email-pill-label is-default" aria-hidden={emailCopied}>
                  {emailAddress}
                </span>
                <span className="email-pill-label is-copied" aria-hidden={!emailCopied}>
                  {copiedLabel}
                </span>
              </span>
              <span className="email-pill-action" aria-hidden="true">
                <Copy className="email-pill-action-icon is-copy" />
                <Check className="email-pill-action-icon is-check" />
              </span>
            </button>
          )}
        </div>
        <span className="hero-sr-only" role="status" aria-live="polite">
          {emailCopied ? `${copiedLabel}: ${emailAddress}` : ""}
        </span>
      </div>

      <aside
        className="dayos-hero-portrait-card"
        aria-label={isZh ? "学者肖像与联系信息" : "Portrait and profile highlights"}
      >
        <div className="hero-portrait-frame">
          {hero.profileImage && (
            <img
              src={hero.profileImage}
              alt={displayName}
              className="hero-portrait-pic"
              width={900}
              height={900}
              draggable={false}
              decoding="async"
              fetchPriority="high"
            />
          )}
        </div>

        <div className="hero-meta-tray">
          {displayDescriptions.length > 0 && (
            <div className="hero-meta-list">
              {displayDescriptions.map((item, index) => {
                const Icon = descriptionIcons[item.icon];
                return (
                  <div className="hero-meta-row" key={`${item.icon || "desc"}-${index}`}>
                    {Icon && <Icon aria-hidden="true" />}
                    <span>{item.text}</span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="hero-meta-footer">
            <div className="hero-social-links">
              {heroSocialLinks.map((item, index) => {
                const Icon = socialIcons[item.icon];
                const openInNewTab = Boolean(item.url) && !/^(mailto:|#)/i.test(item.url);
                return (
                  <a
                    key={`${item.label}-${index}`}
                    aria-label={item.label}
                    title={item.label}
                    href={item.url}
                    target={openInNewTab ? "_blank" : undefined}
                    rel={openInNewTab ? "noreferrer" : undefined}
                    className="hero-social-icon"
                  >
                    {Icon && <Icon aria-hidden="true" />}
                  </a>
                );
              })}
            </div>
            {buildDate && (
              <div className="hero-updated-date">
                {isZh ? (zh?.ui?.actions?.lastUpdated ?? "最近更新") : "UPDATED"} · {buildDate}
              </div>
            )}
          </div>
        </div>
      </aside>

      {preview && (
        <Suspense fallback={null}>
          <ResumePreview url={preview.url} name={displayName} onClose={() => setPreview(null)} />
        </Suspense>
      )}
    </section>
  );
}
