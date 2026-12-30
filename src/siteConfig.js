import { useSyncExternalStore } from "react";
import newsData from "../config/news.json";
import siteData from "../config/site.json";
import publicationData from "../config/publications.json";
import experienceData from "../config/experience.json";
import projectData from "../config/projects.json";
import heroData from "../config/hero.json";
import aboutData from "../config/about.json";
import educationData from "../config/education.json";
import awardsData from "../config/awards.json";
import lifeData from "../config/life.json";
import serviceData from "../config/service.json";
import recommendationsData from "../config/paper-recommendations.json";
import i18nZhData from "../config/i18n-zh.json";
import themeSource from "../config/theme.jsonc?raw";
import previewData from "../config/publication-previews.json";
import { parseConfig } from "./utils/parseConfig";

const initialTheme = parseConfig(themeSource, "config/theme.jsonc", true);

const bundledAssets = import.meta.glob("./assets/**/*", {
  eager: true,
  query: "?url",
  import: "default",
});

function deepClone(value) {
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

function resolveAsset(path, assetUrls = {}, lenient = false) {
  if (!path) return path;
  if (/^(blob:|data:|https?:\/\/)/i.test(path)) return path;
  const normalized = path.startsWith("./") ? path.slice(2) : path;
  if (assetUrls[normalized]) return assetUrls[normalized];
  if (assetUrls[`src/${normalized}`]) return assetUrls[`src/${normalized}`];
  const key = normalized.startsWith("assets/") ? `./${normalized}` : path;
  const asset = bundledAssets[key];
  if (!asset) {
    if (lenient) return "";
    throw new Error(`Config references an unknown asset: ${path}`);
  }
  return asset;
}

export function resolvePublicLink(url, assetUrls = {}) {
  if (!url || typeof url !== "string") return url;
  if (url.startsWith("/") && !url.startsWith("//")) {
    const publicKey = `public${url}`;
    if (assetUrls[publicKey]) return assetUrls[publicKey];
    const base = (import.meta.env?.BASE_URL || "/").replace(/\/+$/, "");
    return base ? `${base}${url}` : url;
  }
  return url;
}

function resolveSegmentsLinks(segments, assetUrls) {
  if (!Array.isArray(segments)) return [];
  return segments.map((segment) => (
    segment?.href
      ? { ...segment, href: resolvePublicLink(segment.href, assetUrls) }
      : segment
  ));
}

const initialRawConfigs = {
  "site.json": siteData,
  "hero.json": heroData,
  "about.json": aboutData,
  "news.json": newsData,
  "publications.json": publicationData,
  "publication-previews.json": previewData,
  "experience.json": experienceData,
  "education.json": educationData,
  "awards.json": awardsData,
  "projects.json": projectData,
  "service.json": serviceData,
  "life.json": lifeData,
  "paper-recommendations.json": recommendationsData,
  "theme.jsonc": initialTheme,
  "i18n-zh.json": i18nZhData,
};

function buildSnapshot(rawConfigs, assetUrls = {}, isDraft = false) {
  const siteCfg = rawConfigs["site.json"] ?? siteData;
  const heroCfg = rawConfigs["hero.json"] ?? heroData;
  const aboutCfg = rawConfigs["about.json"] ?? aboutData;
  const newsCfg = rawConfigs["news.json"] ?? newsData;
  const pubCfg = rawConfigs["publications.json"] ?? publicationData;
  const previewCfg = rawConfigs["publication-previews.json"] ?? previewData;
  const expCfg = rawConfigs["experience.json"] ?? experienceData;
  const eduCfg = rawConfigs["education.json"] ?? educationData;
  const awardsCfg = rawConfigs["awards.json"] ?? awardsData;
  const projectsCfg = rawConfigs["projects.json"] ?? projectData;
  const serviceCfg = rawConfigs["service.json"] ?? serviceData;
  const lifeCfg = rawConfigs["life.json"] ?? lifeData;
  const recCfg = rawConfigs["paper-recommendations.json"] ?? recommendationsData;
  const themeCfg = rawConfigs["theme.jsonc"] ?? initialTheme;
  const zhCfg = rawConfigs["i18n-zh.json"] ?? i18nZhData;

  const resolvedHero = {
    ...heroCfg,
    profileImage: resolveAsset(heroCfg.profileImage, assetUrls, isDraft),
    brandLogo: resolveAsset(heroCfg.brandLogo, assetUrls, isDraft),
    primaryLinks: (heroCfg.primaryLinks || []).map((link) => ({
      ...link,
      url: link.asset
        ? resolveAsset(link.asset, assetUrls, isDraft)
        : resolvePublicLink(link.url, assetUrls),
    })),
  };

  const resolvedAbout = {
    ...aboutCfg,
    headline: Array.isArray(aboutCfg.headline)
      ? resolveSegmentsLinks(aboutCfg.headline, assetUrls)
      : aboutCfg.headline,
    paragraphs: (aboutCfg.paragraphs || []).map((p) => resolveSegmentsLinks(p, assetUrls)),
  };

  const resolvedNews = (newsCfg || []).map((item) => ({
    ...item,
    segments: resolveSegmentsLinks(item.segments, assetUrls),
  }));

  const resolvedPublications = (pubCfg || []).map((publication) => ({
    ...publication,
    image: resolveAsset(publication.image, assetUrls, isDraft),
    link: resolvePublicLink(publication.link, assetUrls),
    code: resolvePublicLink(publication.code, assetUrls),
    project: resolvePublicLink(publication.project, assetUrls),
    pdfUrl: resolvePublicLink(publication.pdfUrl, assetUrls),
  }));

  const resolvedPreviews = Object.fromEntries(
    Object.entries(previewCfg || {}).map(([id, preview]) => [
      id,
      {
        ...preview,
        figure: resolveAsset(preview.figure, assetUrls, isDraft),
        source: resolvePublicLink(preview.source, assetUrls),
      },
    ]),
  );

  const resolvedExperiences = (expCfg || []).map((experience) => ({
    ...experience,
    logo: resolveAsset(experience.logo, assetUrls, isDraft),
  }));

  const resolvedProjects = (projectsCfg || []).map((project) => ({
    ...project,
    image: resolveAsset(project.image, assetUrls, isDraft),
    video: resolveAsset(project.video, assetUrls, isDraft),
    link: resolvePublicLink(project.link, assetUrls),
    homepage: resolvePublicLink(project.homepage, assetUrls),
  }));

  const resolvedLife = {
    ...lifeCfg,
    posts: (lifeCfg.posts || []).map((post) => ({
      ...post,
      resolvedImages: (post.images || [])
        .map((img) => resolveAsset(img, assetUrls, isDraft))
        .filter(Boolean),
    })),
  };

  const resolvedZh = {
    ...zhCfg,
    news: Array.isArray(zhCfg?.news)
      ? zhCfg.news.map((item) => ({
          ...item,
          segments: resolveSegmentsLinks(item.segments, assetUrls),
        }))
      : zhCfg?.news,
    about: zhCfg?.about
      ? {
          ...zhCfg.about,
          paragraphs: Array.isArray(zhCfg.about.paragraphs)
            ? zhCfg.about.paragraphs.map((p) => resolveSegmentsLinks(p, assetUrls))
            : zhCfg.about.paragraphs,
        }
      : zhCfg?.about,
  };

  return {
    site: siteCfg,
    hero: resolvedHero,
    about: resolvedAbout,
    newsItems: resolvedNews,
    publications: resolvedPublications,
    publicationPreviews: resolvedPreviews,
    experiences: resolvedExperiences,
    education: eduCfg,
    awards: awardsCfg,
    projects: resolvedProjects,
    service: serviceCfg,
    life: resolvedLife,
    recommendations: recCfg,
    theme: themeCfg,
    i18nZh: resolvedZh,
    scholarProfileUrl: (heroCfg.socialLinks || []).find((link) => link.icon === "scholar")?.url,
    isDraft,
  };
}

const initialSnapshot = buildSnapshot(initialRawConfigs, {}, false);
let currentSnapshot = initialSnapshot;
const listeners = new Set();

function emitChange() {
  listeners.forEach((listener) => listener());
}

export function getInitialRawConfigs() {
  return deepClone(initialRawConfigs);
}

export function applyTheme(customTheme = currentSnapshot.theme) {
  if (typeof document === "undefined") return;
  const paletteSource = customTheme && typeof customTheme === "object" ? customTheme : initialTheme;
  let stylesheet = document.getElementById("anleeno-theme-vars");
  if (!stylesheet) {
    stylesheet = document.createElement("style");
    stylesheet.id = "anleeno-theme-vars";
    document.head.appendChild(stylesheet);
  }
  const declarations = Object.entries(paletteSource)
    .filter(([name, value]) => name.startsWith("--theme-") && typeof value === "string" && value.trim())
    .map(([name, value]) => `${name}: ${value};`)
    .join(" ");
  // Keep light-mode defaults on :root so dark-mode overrides in index.css continue to win cleanly.
  stylesheet.textContent = `:root { ${declarations} }`;
}

export function setStudioDraft({ configs, assetUrls = {} }) {
  const merged = { ...initialRawConfigs, ...(configs || {}) };
  currentSnapshot = buildSnapshot(merged, assetUrls, true);
  applyTheme(currentSnapshot.theme);
  emitChange();
}

export function clearStudioDraft() {
  currentSnapshot = initialSnapshot;
  applyTheme(initialTheme);
  emitChange();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return currentSnapshot;
}

function getServerSnapshot() {
  return initialSnapshot;
}

export function useSiteConfig() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function isSectionVisible(section) {
  return section?.enabled === true && Array.isArray(section.items) && section.items.length > 0;
}

// Preserve all static named exports for backwards compatibility with existing scripts and unit tests.
export const site = initialSnapshot.site;
export const hero = initialSnapshot.hero;
export const about = initialSnapshot.about;
export const newsItems = initialSnapshot.newsItems;
export const publications = initialSnapshot.publications;
export const publicationPreviews = initialSnapshot.publicationPreviews;
export const experiences = initialSnapshot.experiences;
export const education = initialSnapshot.education;
export const awards = initialSnapshot.awards;
export const projects = initialSnapshot.projects;
export const service = initialSnapshot.service;
export const life = initialSnapshot.life;
export const recommendations = initialSnapshot.recommendations;
export const i18nZh = initialSnapshot.i18nZh;
export const scholarProfileUrl = initialSnapshot.scholarProfileUrl;
