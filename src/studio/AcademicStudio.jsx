import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  BriefcaseBusiness,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileUp,
  FolderKanban,
  Github,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  Minimize2,
  Newspaper,
  Palette,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import {
  clearStudioDraft,
  getInitialRawConfigs,
  setStudioDraft,
} from "../siteConfig";
import {
  markdownToParagraphs,
  markdownToSegments,
  paragraphsToMarkdown,
  segmentsToMarkdown,
} from "./segmentsCodec";
import { readFileAsUpload, sanitizeSlug } from "./imageOptimizer";
import { parseBibtexBatch } from "./bibtexBrowser";
import {
  detectDefaultRepo,
  loadRemoteConfigs,
  pollLatestWorkflowRun,
  publishAtomicCommit,
  verifyRepoAccess,
} from "./githubPublisher";
import { deriveThemeFromHex, THEME_PRESETS } from "./themePresets";
import "./Studio.css";

const SESSION_TAB_KEY = "anleeno-studio-active-tab";
const STUDIO_DRAFT_BACKUP_KEY = "anleeno_studio_draft_backup_v1";
const GH_META_KEY = "anleeno-studio-gh-meta";
const GH_TOKEN_KEY = "anleeno-studio-gh-token";

const TABS = [
  { id: "life", label: "日常", icon: Camera },
  { id: "profile", label: "名片", icon: UserRound },
  { id: "about", label: "简介", icon: Sparkles },
  { id: "news", label: "动态", icon: Newspaper },
  { id: "publications", label: "论文", icon: BookOpen },
  { id: "cv", label: "履历", icon: BriefcaseBusiness },
  { id: "projects", label: "项目", icon: FolderKanban },
  { id: "publish", label: "配色与发布", icon: Palette },
];

const VALID_TAB_IDS = new Set(TABS.map((tab) => tab.id));

const TAB_SECTION_MAP = {
  profile: "top",
  about: "about",
  news: "news",
  publications: "publications",
  cv: "experience",
  projects: "projects",
};

const SOCIAL_LABELS = {
  email: "Email",
  github: "GitHub",
  scholar: "Google Scholar",
  linkedin: "LinkedIn",
};

function resolveValidTab(candidate, fallback = "life") {
  return candidate && VALID_TAB_IDS.has(candidate) ? candidate : fallback;
}

function alignZhArray(zhList, enList) {
  const base = Array.isArray(enList) ? enList : [];
  const source = Array.isArray(zhList) ? zhList : [];
  return base.map((enItem, idx) => (source[idx] ? { ...source[idx] } : { ...enItem }));
}

function isEditableElement(element) {
  if (!element || typeof element !== "object") return false;
  const tag = element.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return Boolean(element.isContentEditable);
}

function currentYearMonth() {
  const now = new Date();
  return `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function moveItem(list, index, delta) {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item);
  return copy;
}

function readStoredGithubSettings() {
  const detected = detectDefaultRepo();
  let meta = {
    repoSlug: detected.owner && detected.repo ? `${detected.owner}/${detected.repo}` : "",
    branch: detected.branch || "main",
    rememberDevice: false,
  };
  let token = "";
  try {
    const savedMeta = JSON.parse(localStorage.getItem(GH_META_KEY) || "null");
    if (savedMeta && typeof savedMeta === "object") {
      meta = { ...meta, ...savedMeta };
    }
    token = sessionStorage.getItem(GH_TOKEN_KEY) || (meta.rememberDevice ? localStorage.getItem(GH_TOKEN_KEY) : "") || "";
  } catch {
    // Storage may be unavailable in private browsing.
  }
  return { ...meta, token };
}

function pruneOrphanPreviews(drafts) {
  const pubs = drafts["publications.json"] || [];
  const validIds = new Set(pubs.map((p) => p.id));
  const previews = drafts["publication-previews.json"] || {};
  const cleaned = {};
  for (const [id, value] of Object.entries(previews)) {
    if (validIds.has(id)) cleaned[id] = value;
  }
  return cleaned;
}

function pruneOrphanZhPublications(drafts) {
  const zh = drafts["i18n-zh.json"];
  if (!zh?.publications || typeof zh.publications !== "object") return zh;
  const validIds = new Set((drafts["publications.json"] || []).map((p) => p.id));
  const nextPubs = {};
  for (const [id, value] of Object.entries(zh.publications)) {
    if (validIds.has(id)) nextPubs[id] = value;
  }
  return { ...zh, publications: nextPubs };
}

function normalizeLifePostsForSave(lifeConfig) {
  const usedIds = new Set();
  const posts = (lifeConfig.posts || []).map((post, idx) => {
    const rawId = sanitizeSlug(post.id || post.title || `moment-${idx + 1}`, `moment-${idx + 1}`);
    let uniqueId = rawId;
    let suffix = 2;
    while (usedIds.has(uniqueId)) {
      uniqueId = `${rawId}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(uniqueId);
    const primaryText = (post.text || "").trim() || (post.textZh || "").trim() || "New moment";
    const normalized = {
      id: uniqueId,
      date: (post.date || "").trim() || currentYearMonth(),
      category: (post.category || "").trim() || "daily",
      text: primaryText,
      images: Array.isArray(post.images) ? post.images.filter(Boolean).slice(0, 4) : [],
    };
    if (post.pinned) normalized.pinned = true;
    if ((post.title || "").trim()) normalized.title = post.title.trim();
    if ((post.titleZh || "").trim()) normalized.titleZh = post.titleZh.trim();
    if ((post.textZh || "").trim()) normalized.textZh = post.textZh.trim();
    if ((post.location || "").trim()) normalized.location = post.location.trim();
    if ((post.locationZh || "").trim()) normalized.locationZh = post.locationZh.trim();
    if ((post.mood || "").trim()) normalized.mood = post.mood.trim();
    return normalized;
  });
  return {
    ...lifeConfig,
    title: (lifeConfig.title || "").trim() || "Life & Field Notes",
    subtitle: typeof lifeConfig.subtitle === "string" ? lifeConfig.subtitle : "",
    homePreviewCount: Math.max(1, Math.min(6, Number(lifeConfig.homePreviewCount) || 4)),
    posts,
  };
}

export default function AcademicStudio({ initialTab = "life", onClose, onNavigateView }) {
  const initialBaseSignature = useMemo(() => JSON.stringify(getInitialRawConfigs()), []);
  const [activeTab, setActiveTab] = useState(() => {
    try {
      return resolveValidTab(initialTab || sessionStorage.getItem(SESSION_TAB_KEY), "life");
    } catch {
      return resolveValidTab(initialTab, "life");
    }
  });
  const [collapsed, setCollapsed] = useState(false);
  const [drafts, setDrafts] = useState(() => getInitialRawConfigs());
  const [uploads, setUploads] = useState([]);
  const [assetUrls, setAssetUrls] = useState({});
  const [dirty, setDirty] = useState(false);
  const [editLang, setEditLang] = useState("zh");
  const [expandedPostId, setExpandedPostId] = useState(null);
  const [expandedPaperId, setExpandedPaperId] = useState(null);
  const [showBibtexBox, setShowBibtexBox] = useState(false);
  const [bibtexInput, setBibtexInput] = useState("");
  const [bibtexAuthor, setBibtexAuthor] = useState(() => drafts["hero.json"]?.name || "");
  const [bibtexNotice, setBibtexNotice] = useState("");

  // Save & Deploy state
  const [localApiAvailable, setLocalApiAvailable] = useState(false);
  const [publishTarget, setPublishTarget] = useState("auto");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);
  const [saveErrors, setSaveErrors] = useState([]);

  // GitHub Owner Auth state
  const initialGh = useMemo(() => readStoredGithubSettings(), []);
  const [ghRepoSlug, setGhRepoSlug] = useState(initialGh.repoSlug);
  const [ghBranch, setGhBranch] = useState(initialGh.branch);
  const [ghToken, setGhToken] = useState(initialGh.token);
  const [ghRemember, setGhRemember] = useState(initialGh.rememberDevice);
  const [ghVerified, setGhVerified] = useState(null);
  const [ghVerifying, setGhVerifying] = useState(false);
  const [ghAuthError, setGhAuthError] = useState("");
  const [showTokenGuide, setShowTokenGuide] = useState(false);
  const [workflowStatus, setWorkflowStatus] = useState(null);
  const bodyRef = useRef(null);
  const pollDelayRef = useRef(null);
  const pollTimerRef = useRef(null);
  const isMountedRef = useRef(true);

  const clearWorkflowTimers = useCallback(() => {
    if (pollDelayRef.current) {
      clearTimeout(pollDelayRef.current);
      pollDelayRef.current = null;
    }
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearWorkflowTimers();
    };
  }, [clearWorkflowTimers]);

  useEffect(() => {
    if (initialTab && VALID_TAB_IDS.has(initialTab)) {
      setActiveTab(initialTab);
      setCollapsed(false);
    }
  }, [initialTab]);

  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_TAB_KEY, activeTab);
    } catch { /* Optional */ }
  }, [activeTab]);

  // Smoothly scroll the drawer body back to top whenever the active tab changes.
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const prefersReducedMotion = typeof window !== "undefined"
      && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (typeof body.scrollTo === "function") {
      body.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
    } else {
      body.scrollTop = 0;
    }
  }, [activeTab]);

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    document.body.classList.toggle("studio-docked", !collapsed);
    return () => {
      document.body.classList.remove("studio-docked");
    };
  }, [collapsed]);

  // Safe Escape handling: never conflict with open dialogs or active form inputs,
  // and never silently close/discard when unsaved edits or uploads exist.
  useEffect(() => {
    if (collapsed) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      if (typeof document !== "undefined") {
        if (document.querySelector("dialog[open]")) return;
        if (isEditableElement(document.activeElement)) return;
      }
      event.preventDefault();
      if (dirty || uploads.length > 0) {
        setCollapsed(true);
      } else if (onClose) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [collapsed, dirty, uploads.length, onClose]);

  // Check if local Vite dev server write API is available on loopback.
  useEffect(() => {
    let active = true;
    fetch("/__studio_api/ping", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.ok) setLocalApiAvailable(true);
      })
      .catch(() => {
        if (active) setLocalApiAvailable(false);
      });
    return () => { active = false; };
  }, []);

  // Auto-verify stored GitHub token if present on load.
  useEffect(() => {
    if (!initialGh.token || !initialGh.repoSlug.includes("/")) return;
    const [owner, repo] = initialGh.repoSlug.split("/");
    let active = true;
    verifyRepoAccess({ token: initialGh.token, owner, repo, branch: initialGh.branch })
      .then((info) => {
        if (active) setGhVerified(info);
      })
      .catch(() => {
        // User can re-verify manually.
      });
    return () => { active = false; };
  }, [initialGh]);

  useEffect(() => {
    try {
      const rawBackup = sessionStorage.getItem(STUDIO_DRAFT_BACKUP_KEY);
      if (rawBackup) {
        const parsed = JSON.parse(rawBackup);
        if (parsed?.baseSignature === initialBaseSignature && parsed?.drafts && typeof parsed.drafts === "object") {
          setDrafts((prev) => ({ ...prev, ...parsed.drafts }));
          setDirty(true);
        } else {
          sessionStorage.removeItem(STUDIO_DRAFT_BACKUP_KEY);
        }
      }
    } catch { /* Optional */ }
  }, [initialBaseSignature]);

  // Sync live 0ms preview cleanly via effect (never inside a React state updater).
  useEffect(() => {
    if (dirty) {
      try {
        sessionStorage.setItem(
          STUDIO_DRAFT_BACKUP_KEY,
          JSON.stringify({ baseSignature: initialBaseSignature, drafts }),
        );
      } catch { /* Ignore quota errors */ }
    }
    if (!dirty && Object.keys(assetUrls).length === 0) return;
    setStudioDraft({ configs: drafts, assetUrls });
  }, [drafts, assetUrls, dirty, initialBaseSignature]);

  const updateConfig = useCallback((filename, updater) => {
    setDrafts((prev) => {
      const nextSlice = typeof updater === "function" ? updater(prev[filename]) : updater;
      const next = { ...prev, [filename]: nextSlice };
      if (filename === "publications.json") {
        next["publication-previews.json"] = pruneOrphanPreviews(next);
        next["i18n-zh.json"] = pruneOrphanZhPublications(next);
      }
      return next;
    });
    setDirty(true);
    setSaveErrors([]);
    setSaveMessage(null);
  }, []);

  const updateMultiConfigs = useCallback((mutator) => {
    setDrafts((prev) => {
      const next = mutator({ ...prev });
      next["publication-previews.json"] = pruneOrphanPreviews(next);
      next["i18n-zh.json"] = pruneOrphanZhPublications(next);
      return next;
    });
    setDirty(true);
    setSaveErrors([]);
    setSaveMessage(null);
  }, []);

  const handleUploadAsset = useCallback(async (file, targetDir, options = {}) => {
    const result = await readFileAsUpload(file, targetDir, options);
    setAssetUrls((prev) => ({
      ...prev,
      [result.configAssetPath]: result.previewUrl,
      [result.repoPath]: result.previewUrl,
    }));
    setUploads((prev) => [
      ...prev.filter((u) => u.path !== result.repoPath),
      { path: result.repoPath, base64: result.base64 },
    ]);
    return result;
  }, []);

  const handleReset = () => {
    const fresh = getInitialRawConfigs();
    const urlsToRevoke = new Set(Object.values(assetUrls));
    clearStudioDraft();
    urlsToRevoke.forEach((url) => {
      if (typeof url === "string" && url.startsWith("blob:")) {
        try { URL.revokeObjectURL(url); } catch { /* Ignore */ }
      }
    });
    setDrafts(fresh);
    setUploads([]);
    setAssetUrls({});
    setDirty(false);
    setSaveErrors([]);
    setSaveMessage(null);
    try { sessionStorage.removeItem(STUDIO_DRAFT_BACKUP_KEY); } catch { /* Optional */ }
  };

  const persistGithubCredentials = (token, repoSlug, branch, remember) => {
    try {
      localStorage.setItem(GH_META_KEY, JSON.stringify({ repoSlug, branch, rememberDevice: remember }));
      sessionStorage.setItem(GH_TOKEN_KEY, token);
      if (remember) localStorage.setItem(GH_TOKEN_KEY, token);
      else localStorage.removeItem(GH_TOKEN_KEY);
    } catch { /* Optional */ }
  };

  const handleVerifyGithub = async () => {
    setGhAuthError("");
    const [owner, repo] = (ghRepoSlug || "").trim().split("/");
    if (!owner || !repo) {
      setGhAuthError("仓库格式应为 用户名/仓库名，例如 yourname/yourname.github.io");
      return;
    }
    setGhVerifying(true);
    try {
      const info = await verifyRepoAccess({
        token: ghToken,
        owner,
        repo,
        branch: ghBranch || "main",
      });
      setGhVerified(info);
      persistGithubCredentials(ghToken.trim(), `${owner}/${repo}`, ghBranch || "main", ghRemember);
    } catch (error) {
      setGhVerified(null);
      setGhAuthError(error.message || "验证失败，请检查 Token 权限与仓库名。");
    } finally {
      setGhVerifying(false);
    }
  };

  const handlePullRemoteConfigs = async () => {
    if (!ghVerified) return;
    const [owner, repo] = ghVerified.fullName.split("/");
    setGhVerifying(true);
    setGhAuthError("");
    try {
      const remote = await loadRemoteConfigs({
        token: ghToken.trim(),
        owner,
        repo,
        branch: ghBranch || "main",
        filenames: Object.keys(drafts),
      });
      if (Object.keys(remote).length > 0) {
        updateMultiConfigs((prev) => ({ ...prev, ...remote }));
        setSaveMessage({ type: "info", text: `已从 ${ghVerified.fullName} 同步最新配置。` });
      }
    } catch (error) {
      setGhAuthError(error.message || "拉取远程配置失败。");
    } finally {
      setGhVerifying(false);
    }
  };

  const handleDisconnectGithub = () => {
    clearWorkflowTimers();
    setGhVerified(null);
    setGhToken("");
    setWorkflowStatus(null);
    try {
      sessionStorage.removeItem(GH_TOKEN_KEY);
      localStorage.removeItem(GH_TOKEN_KEY);
    } catch { /* Optional */ }
  };

  const startWorkflowPolling = (owner, repo, commitSha, token) => {
    clearWorkflowTimers();
    let attempts = 0;
    const check = async () => {
      if (!isMountedRef.current) return;
      attempts += 1;
      try {
        const run = await pollLatestWorkflowRun({ token, owner, repo, commitSha });
        if (!isMountedRef.current) return;
        if (run) {
          setWorkflowStatus(run);
          if (run.status === "completed" || attempts >= 24) {
            clearWorkflowTimers();
          }
        } else if (attempts >= 24) {
          clearWorkflowTimers();
        }
      } catch {
        if (attempts >= 6) {
          clearWorkflowTimers();
        }
      }
    };
    pollDelayRef.current = setTimeout(check, 2500);
    pollTimerRef.current = setInterval(check, 5000);
  };

  const effectiveSaveMode = publishTarget === "github"
    ? "github"
    : (localApiAvailable ? "local" : "github");

  const handleSaveOrPublish = async () => {
    setSaveErrors([]);
    setSaveMessage(null);

    const normalizePillars = (list) => (list || [])
      .map((item) => {
        const label = (item?.label || "").trim();
        const tag = (item?.tag || "").trim() || label;
        return label ? { label, tag } : null;
      })
      .filter(Boolean);

    const preparedAbout = {
      ...(drafts["about.json"] || {}),
      quote: {
        text: "",
        author: "",
        ...(drafts["about.json"]?.quote || {}),
      },
      ...(Array.isArray(drafts["about.json"]?.pillars)
        ? { pillars: normalizePillars(drafts["about.json"].pillars) }
        : {}),
    };

    const preparedNews = (drafts["news.json"] || []).map((item) => ({
      ...item,
      date: (item.date || "").trim() || currentYearMonth(),
    }));

    const preparedZhNews = Array.isArray(drafts["i18n-zh.json"]?.news)
      ? preparedNews.map((enItem, idx) => {
        const zhItem = drafts["i18n-zh.json"].news[idx] || enItem;
        return {
          ...zhItem,
          date: (zhItem.date || "").trim() || enItem.date,
        };
      })
      : drafts["i18n-zh.json"]?.news;

    const preparedZh = {
      ...(drafts["i18n-zh.json"] || {}),
      ...(preparedZhNews ? { news: preparedZhNews } : {}),
      ...(Array.isArray(drafts["i18n-zh.json"]?.about?.pillars)
        ? {
          about: {
            ...drafts["i18n-zh.json"].about,
            pillars: normalizePillars(drafts["i18n-zh.json"].about.pillars),
          },
        }
        : {}),
    };

    const stripOptionalEmpty = (obj, keys) => {
      const next = { ...obj };
      for (const key of keys) {
        if (key in next && typeof next[key] === "string") {
          const trimmed = next[key].trim();
          if (trimmed) next[key] = trimmed;
          else delete next[key];
        }
      }
      return next;
    };

    const preparedPublications = (drafts["publications.json"] || []).map((paper) => (
      stripOptionalEmpty(paper, ["summary", "ccf", "code", "project", "pdfUrl"])
    ));

    const preparedProjects = (drafts["projects.json"] || []).map((proj) => (
      stripOptionalEmpty(proj, ["note", "link", "homepage", "video"])
    ));

    const preparedExperience = (drafts["experience.json"] || []).map((exp) => ({
      ...exp,
      details: (exp.details || []).filter((d) => (d?.label || "").trim() && (d?.text || "").trim()),
    }));

    const preparedEducation = {
      ...(drafts["education.json"] || { enabled: false, items: [] }),
      items: (drafts["education.json"]?.items || []).map((item, idx) => ({
        ...item,
        institution: (item.institution || "").trim()
          || (drafts["i18n-zh.json"]?.education?.[idx]?.institution || "").trim()
          || "Institution",
      })),
    };

    const preparedAwards = {
      ...(drafts["awards.json"] || { enabled: false, items: [] }),
      items: (drafts["awards.json"]?.items || []).map((item, idx) => ({
        ...item,
        title: (item.title || "").trim()
          || (drafts["i18n-zh.json"]?.awards?.[idx]?.title || "").trim()
          || "Award",
      })),
    };

    const preparedConfigs = {
      ...drafts,
      "about.json": preparedAbout,
      "news.json": preparedNews,
      "i18n-zh.json": pruneOrphanZhPublications({
        ...drafts,
        "publications.json": preparedPublications,
        "i18n-zh.json": preparedZh,
      }),
      "publications.json": preparedPublications,
      "projects.json": preparedProjects,
      "experience.json": preparedExperience,
      "education.json": preparedEducation,
      "awards.json": preparedAwards,
      "life.json": normalizeLifePostsForSave(drafts["life.json"]),
      "publication-previews.json": pruneOrphanPreviews({
        ...drafts,
        "publications.json": preparedPublications,
      }),
    };

    if (effectiveSaveMode === "local") {
      setSaving(true);
      try {
        const res = await fetch("/__studio_api/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ configs: preparedConfigs, uploads }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setSaveErrors(data.errors || [data.error || "保存失败。"]);
        } else {
          setDrafts(preparedConfigs);
          setUploads([]);
          setDirty(false);
          setStudioDraft({ configs: preparedConfigs, assetUrls });
          try { sessionStorage.removeItem(STUDIO_DRAFT_BACKUP_KEY); } catch { /* Optional */ }
          setSaveMessage({
            type: "success",
            text: `已保存到本地项目（${data.savedConfigs?.length || 0} 份配置${data.savedUploads?.length ? ` + ${data.savedUploads.length} 个新文件` : ""}）`,
          });
        }
      } catch (error) {
        setSaveErrors([error.message || "无法连接本地开发服务器保存接口。"]);
      } finally {
        setSaving(false);
      }
      return;
    }

    // Online owner-only GitHub Pages atomic commit publish.
    if (!ghVerified) {
      setActiveTab("publish");
      setSaveErrors(["请先在「配色与发布」标签中验证你的 GitHub 站长 Token。"]);
      return;
    }

    const [owner, repo] = ghVerified.fullName.split("/");
    setSaving(true);
    try {
      const result = await publishAtomicCommit({
        token: ghToken.trim(),
        owner,
        repo,
        branch: ghBranch || "main",
        message: `Update homepage via Owner Studio (${new Date().toISOString().slice(0, 16)})`,
        configs: preparedConfigs,
        uploads,
      });
      setDrafts(preparedConfigs);
      setUploads([]);
      setDirty(false);
      setStudioDraft({ configs: preparedConfigs, assetUrls });
      try { sessionStorage.removeItem(STUDIO_DRAFT_BACKUP_KEY); } catch { /* Optional */ }
      setWorkflowStatus({ status: "queued", conclusion: null, htmlUrl: `https://github.com/${owner}/${repo}/actions` });
      setSaveMessage({
        type: "success",
        text: "已发布到 GitHub！GitHub Actions 正在自动构建部署（通常约 45 秒上线）。",
        link: result.commitUrl,
      });
      startWorkflowPolling(owner, repo, result.commitSha, ghToken.trim());
    } catch (error) {
      setSaveErrors([error.message || "发布到 GitHub 失败，请确认网络与 Token 权限。"]);
    } finally {
      setSaving(false);
    }
  };

  // ======== Section Helpers ========
  const handleAddLifePost = () => {
    const newId = `moment-${Date.now().toString(36)}`;
    const newPost = {
      id: newId,
      date: currentYearMonth(),
      category: "daily",
      title: "",
      titleZh: "",
      text: "记录此刻的想法或生活片段...",
      textZh: "记录此刻的想法或生活片段...",
      location: "",
      locationZh: "",
      mood: "",
      images: [],
    };
    updateConfig("life.json", (prev) => ({
      ...prev,
      posts: [newPost, ...(prev.posts || [])],
    }));
    setExpandedPostId(newId);
    if (onNavigateView) onNavigateView("life");
  };

  const handleLifePhotoUpload = async (postIndex, fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const currentImages = drafts["life.json"]?.posts?.[postIndex]?.images || [];
    const remainingSlots = Math.max(0, 4 - currentImages.length);
    const chosen = files.slice(0, remainingSlots);
    const addedUrls = {};
    const newPaths = [];
    const newUploadRecords = [];

    try {
      for (const file of chosen) {
        const res = await readFileAsUpload(file, "src/assets/life", {
          maxDimension: 1600,
          quality: 0.86,
          prefix: "life",
        });
        addedUrls[res.configAssetPath] = res.previewUrl;
        addedUrls[res.repoPath] = res.previewUrl;
        newPaths.push(res.configAssetPath);
        newUploadRecords.push({ path: res.repoPath, base64: res.base64 });
      }
    } catch (error) {
      setSaveErrors([error?.message || "照片上传失败，请重试。"]);
      return;
    }

    if (!newPaths.length) return;
    setAssetUrls((prev) => ({ ...prev, ...addedUrls }));
    setUploads((prev) => {
      const addedPaths = new Set(newUploadRecords.map((item) => item.path));
      return [...prev.filter((u) => !addedPaths.has(u.path)), ...newUploadRecords];
    });
    updateConfig("life.json", (prev) => {
      const posts = [...(prev.posts || [])];
      if (!posts[postIndex]) return prev;
      posts[postIndex] = {
        ...posts[postIndex],
        images: [...(posts[postIndex].images || []), ...newPaths].slice(0, 4),
      };
      return { ...prev, posts };
    });
  };

  const handleImportBibtex = () => {
    const existingIds = (drafts["publications.json"] || []).map((p) => p.id);
    const parsed = parseBibtexBatch(bibtexInput, {
      highlightAuthor: bibtexAuthor || drafts["hero.json"]?.name || "",
      existingIds,
      defaultImage: "assets/publications/placeholder-card.svg",
    });
    if (!parsed.length) {
      setBibtexNotice("未识别到有效的 BibTeX 条目，请粘贴完整的 @inproceedings{...} 或 @article{...}。");
      return;
    }
    updateConfig("publications.json", (prev) => [...parsed, ...(prev || [])]);
    setBibtexInput("");
    setBibtexNotice(`已成功解析并添加 ${parsed.length} 篇论文！可在下方直接微调或替换封面。`);
    setExpandedPaperId(parsed[0].id);
  };

  // Collapsed floating pill
  if (collapsed) {
    return (
      <div className="studio-floating-pill">
        <button
          type="button"
          className="studio-pill-expand"
          onClick={() => setCollapsed(false)}
        >
          <Lock size={14} strokeWidth={1.85} aria-hidden="true" />
          <span>展开主页编辑器{dirty ? " · 未保存" : ""}</span>
        </button>
        <button
          type="button"
          className="studio-pill-close"
          aria-label="关闭编辑器"
          onClick={onClose}
        >
          <X size={14} strokeWidth={1.85} aria-hidden="true" />
        </button>
      </div>
    );
  }

  const lifeCfg = drafts["life.json"];
  const heroCfg = drafts["hero.json"];
  const siteCfg = drafts["site.json"];
  const zhCfg = drafts["i18n-zh.json"];
  const aboutCfg = drafts["about.json"];
  const newsCfg = drafts["news.json"] || [];
  const pubCfg = drafts["publications.json"] || [];
  const expCfg = drafts["experience.json"] || [];
  const eduCfg = drafts["education.json"];
  const awardsCfg = drafts["awards.json"];
  const projCfg = drafts["projects.json"] || [];
  const serviceCfg = drafts["service.json"];
  const themeCfg = drafts["theme.jsonc"] || {};

  const emailLink = (heroCfg.socialLinks || []).find((s) => s.icon === "email");
  const scholarLink = (heroCfg.socialLinks || []).find((s) => s.icon === "scholar");
  const githubLink = (heroCfg.socialLinks || []).find((s) => s.icon === "github");
  const linkedinLink = (heroCfg.socialLinks || []).find((s) => s.icon === "linkedin");

  const updateSocialUrl = (iconKey, rawValue) => {
    const trimmed = (rawValue || "").trim();
    const isEmpty = !trimmed || trimmed === "mailto:";
    updateConfig("hero.json", (prev) => {
      const existing = prev.socialLinks || [];
      const hasEntry = existing.some((item) => item.icon === iconKey);
      let socialLinks;
      if (isEmpty) {
        socialLinks = existing.filter((item) => item.icon !== iconKey);
      } else if (hasEntry) {
        socialLinks = existing.map((item) => (
          item.icon === iconKey ? { ...item, url: trimmed } : item
        ));
      } else {
        socialLinks = [
          ...existing,
          { label: SOCIAL_LABELS[iconKey] || iconKey, icon: iconKey, url: trimmed },
        ];
      }
      const primaryLinks = iconKey === "scholar" && !isEmpty
        ? (prev.primaryLinks || []).map((item) => (
            /scholar/i.test(item.label) ? { ...item, url: trimmed } : item
          ))
        : prev.primaryLinks;
      return { ...prev, socialLinks, primaryLinks };
    });
  };

  return (
    <aside className="studio-drawer" aria-label="站长可视化主页工作室">
      <div className="studio-header">
        <div className="studio-header-title">
          <span className="studio-badge-icon" aria-hidden="true">
            <Lock size={14} strokeWidth={1.9} />
          </span>
          <div>
            <h2>站长内容工作室</h2>
            <p className="studio-status-sub">
              {localApiAvailable
                ? "本地即时预览 · 一键写入项目文件"
                : (ghVerified ? `已连接 @${ghVerified.login} · ${ghVerified.fullName}` : "线上站长模式 · 实时预览")}
            </p>
          </div>
        </div>
        <div className="studio-header-actions">
          <button
            type="button"
            className="studio-icon-btn"
            title="折叠为悬浮胶囊"
            aria-label="折叠编辑器"
            onClick={() => setCollapsed(true)}
          >
            <Minimize2 size={15} strokeWidth={1.8} />
          </button>
          <button
            type="button"
            className="studio-icon-btn"
            title="关闭工作室"
            aria-label="关闭工作室"
            onClick={onClose}
          >
            <X size={16} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <nav className="studio-tabs" aria-label="编辑模块导航">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`studio-tab${isActive ? " is-active" : ""}`}
              onClick={() => {
                setActiveTab(tab.id);
                if (!onNavigateView) return;
                if (tab.id === "life") onNavigateView("life");
                else if (tab.id !== "publish") onNavigateView("academic", TAB_SECTION_MAP[tab.id] || "top");
              }}
            >
              <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="studio-body" ref={bodyRef}>
        {/* ==================== TAB 1: DAILY LIFE ==================== */}
        {activeTab === "life" && (
          <div className="studio-section-stack">
            <div className="studio-card">
              <div className="studio-card-head">
                <h3>生活随记设置</h3>
                <button type="button" className="studio-primary-sm" onClick={handleAddLifePost}>
                  <Plus size={14} strokeWidth={2} aria-hidden="true" />
                  <span>发布新日常</span>
                </button>
              </div>
              <div className="studio-toggle-row">
                <label className="studio-check">
                  <input
                    type="checkbox"
                    checked={Boolean(lifeCfg.enabled)}
                    onChange={(e) => updateConfig("life.json", (prev) => ({ ...prev, enabled: e.target.checked }))}
                  />
                  <span>顶部导航显示「生活 / Life」独立页面</span>
                </label>
                <label className="studio-check">
                  <input
                    type="checkbox"
                    checked={Boolean(lifeCfg.showOnAcademicHome)}
                    onChange={(e) => updateConfig("life.json", (prev) => ({ ...prev, showOnAcademicHome: e.target.checked }))}
                  />
                  <span>在学术主页底部展示精选预览卡片</span>
                </label>
              </div>
              <div className="studio-grid-2">
                <label className="studio-field">
                  <span>中文标题</span>
                  <input
                    type="text"
                    value={lifeCfg.titleZh || ""}
                    onChange={(e) => updateConfig("life.json", (prev) => ({ ...prev, titleZh: e.target.value }))}
                  />
                </label>
                <label className="studio-field">
                  <span>English Title</span>
                  <input
                    type="text"
                    value={lifeCfg.title || ""}
                    onChange={(e) => updateConfig("life.json", (prev) => ({ ...prev, title: e.target.value }))}
                  />
                </label>
              </div>
              <div className="studio-grid-2">
                <label className="studio-field">
                  <span>中文简介副标题</span>
                  <input
                    type="text"
                    value={lifeCfg.subtitleZh || ""}
                    onChange={(e) => updateConfig("life.json", (prev) => ({ ...prev, subtitleZh: e.target.value }))}
                  />
                </label>
                <label className="studio-field">
                  <span>English Subtitle</span>
                  <input
                    type="text"
                    value={lifeCfg.subtitle || ""}
                    onChange={(e) => updateConfig("life.json", (prev) => ({ ...prev, subtitle: e.target.value }))}
                  />
                </label>
              </div>
            </div>

            <div className="studio-list-stack">
              {(lifeCfg.posts || []).map((post, idx) => {
                const isOpen = expandedPostId === post.id || (expandedPostId === null && idx === 0);
                const previewTitle = post.titleZh || post.title || (post.textZh || post.text || "").slice(0, 26);
                return (
                  <div className="studio-item-card" key={post.id}>
                    <div className="studio-item-head">
                      <button
                        type="button"
                        className="studio-item-toggle"
                        onClick={() => setExpandedPostId(isOpen ? "" : post.id)}
                      >
                        <span className="studio-mono-tag">{post.date}</span>
                        <span className="studio-item-title">{previewTitle || "未命名随记"}</span>
                        {post.pinned && <Pin size={12} className="studio-pin-indicator" aria-hidden="true" />}
                      </button>
                      <div className="studio-item-controls">
                        <button
                          type="button"
                          className="studio-mini-btn"
                          title="上移"
                          disabled={idx === 0}
                          onClick={() => updateConfig("life.json", (prev) => ({ ...prev, posts: moveItem(prev.posts, idx, -1) }))}
                        >
                          <ChevronUp size={14} />
                        </button>
                        <button
                          type="button"
                          className="studio-mini-btn"
                          title="下移"
                          disabled={idx === lifeCfg.posts.length - 1}
                          onClick={() => updateConfig("life.json", (prev) => ({ ...prev, posts: moveItem(prev.posts, idx, 1) }))}
                        >
                          <ChevronDown size={14} />
                        </button>
                        <button
                          type="button"
                          className="studio-mini-btn is-danger"
                          title="删除"
                          onClick={() => {
                            if (expandedPostId === post.id) setExpandedPostId("");
                            updateConfig("life.json", (prev) => ({
                              ...prev,
                              posts: prev.posts.filter((_, i) => i !== idx),
                            }));
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="studio-item-body">
                        <div className="studio-grid-3">
                          <label className="studio-field">
                            <span>日期</span>
                            <input
                              type="text"
                              value={post.date || ""}
                              placeholder="2026.12"
                              onChange={(e) => updateConfig("life.json", (prev) => {
                                const posts = [...prev.posts];
                                posts[idx] = { ...posts[idx], date: e.target.value };
                                return { ...prev, posts };
                              })}
                            />
                          </label>
                          <label className="studio-field">
                            <span>分类</span>
                            <select
                              value={post.category || "daily"}
                              onChange={(e) => updateConfig("life.json", (prev) => {
                                const posts = [...prev.posts];
                                posts[idx] = { ...posts[idx], category: e.target.value };
                                return { ...prev, posts };
                              })}
                            >
                              {(lifeCfg.categories || []).filter((c) => c.id !== "all").map((cat) => (
                                <option key={cat.id} value={cat.id}>{cat.labelZh || cat.label}</option>
                              ))}
                            </select>
                          </label>
                          <label className="studio-field">
                            <span>心情 / 标签</span>
                            <input
                              type="text"
                              value={post.mood || ""}
                              placeholder="如 Quiet Focus"
                              onChange={(e) => updateConfig("life.json", (prev) => {
                                const posts = [...prev.posts];
                                posts[idx] = { ...posts[idx], mood: e.target.value };
                                return { ...prev, posts };
                              })}
                            />
                          </label>
                        </div>

                        <div className="studio-grid-2">
                          <label className="studio-field">
                            <span>中文标题（可选）</span>
                            <input
                              type="text"
                              value={post.titleZh || ""}
                              placeholder="可留空，像朋友圈一样只写正文"
                              onChange={(e) => updateConfig("life.json", (prev) => {
                                const posts = [...prev.posts];
                                posts[idx] = { ...posts[idx], titleZh: e.target.value };
                                return { ...prev, posts };
                              })}
                            />
                          </label>
                          <label className="studio-field">
                            <span>地点（可选）</span>
                            <input
                              type="text"
                              value={post.locationZh || ""}
                              placeholder="如 所在城市 / 地点"
                              onChange={(e) => updateConfig("life.json", (prev) => {
                                const posts = [...prev.posts];
                                const prevLoc = posts[idx].location;
                                const prevLocZh = posts[idx].locationZh;
                                const syncEn = !prevLoc || prevLoc === prevLocZh;
                                posts[idx] = {
                                  ...posts[idx],
                                  locationZh: e.target.value,
                                  location: syncEn ? e.target.value : prevLoc,
                                };
                                return { ...prev, posts };
                              })}
                            />
                          </label>
                        </div>

                        <label className="studio-field">
                          <span>正文内容（支持只写中文，自动兼容英文视图）</span>
                          <textarea
                            rows={3}
                            value={post.textZh ?? post.text ?? ""}
                            onChange={(e) => updateConfig("life.json", (prev) => {
                              const posts = [...prev.posts];
                              const prevText = posts[idx].text;
                              const prevZh = posts[idx].textZh;
                              const syncEn = !prevText || prevText === prevZh;
                              posts[idx] = {
                                ...posts[idx],
                                textZh: e.target.value,
                                text: syncEn ? e.target.value : prevText,
                              };
                              return { ...prev, posts };
                            })}
                          />
                        </label>

                        <div className="studio-photo-manager">
                          <div className="studio-photo-bar">
                            <span>配图（{(post.images || []).length} / 4，上传自动压缩至 1600px）</span>
                            {(post.images || []).length < 4 && (
                              <label className="studio-upload-btn">
                                <ImagePlus size={14} strokeWidth={1.8} aria-hidden="true" />
                                <span>上传照片</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  multiple
                                  hidden
                                  onChange={(e) => {
                                    void handleLifePhotoUpload(idx, e.target.files);
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                            )}
                          </div>
                          {(post.images || []).length > 0 && (
                            <div className="studio-thumb-row">
                              {post.images.map((imgPath, imgIdx) => (
                                <div className="studio-thumb-chip" key={`${imgPath}-${imgIdx}`}>
                                  <span className="studio-thumb-name">{imgPath.split("/").pop()}</span>
                                  <button
                                    type="button"
                                    aria-label="移除这张照片"
                                    onClick={() => updateConfig("life.json", (prev) => {
                                      const posts = [...prev.posts];
                                      posts[idx] = {
                                        ...posts[idx],
                                        images: posts[idx].images.filter((_, i) => i !== imgIdx),
                                      };
                                      return { ...prev, posts };
                                    })}
                                  >
                                    <X size={12} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <label className="studio-check">
                          <input
                            type="checkbox"
                            checked={Boolean(post.pinned)}
                            onChange={(e) => updateConfig("life.json", (prev) => {
                              const posts = [...prev.posts];
                              posts[idx] = { ...posts[idx], pinned: e.target.checked };
                              return { ...prev, posts };
                            })}
                          />
                          <span>置顶这条日常</span>
                        </label>

                        <details className="studio-collapsible">
                          <summary>英文对照版本（可选）</summary>
                          <div className="studio-collapsible-body">
                            <label className="studio-field">
                              <span>English Title</span>
                              <input
                                type="text"
                                value={post.title || ""}
                                onChange={(e) => updateConfig("life.json", (prev) => {
                                  const posts = [...prev.posts];
                                  posts[idx] = { ...posts[idx], title: e.target.value };
                                  return { ...prev, posts };
                                })}
                              />
                            </label>
                            <label className="studio-field">
                              <span>English Text</span>
                              <textarea
                                rows={2}
                                value={post.text || ""}
                                onChange={(e) => updateConfig("life.json", (prev) => {
                                  const posts = [...prev.posts];
                                  posts[idx] = { ...posts[idx], text: e.target.value };
                                  return { ...prev, posts };
                                })}
                              />
                            </label>
                            <label className="studio-field">
                              <span>Location (EN)</span>
                              <input
                                type="text"
                                value={post.location || ""}
                                onChange={(e) => updateConfig("life.json", (prev) => {
                                  const posts = [...prev.posts];
                                  posts[idx] = { ...posts[idx], location: e.target.value };
                                  return { ...prev, posts };
                                })}
                              />
                            </label>
                          </div>
                        </details>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: PROFILE / HERO ==================== */}
        {activeTab === "profile" && (
          <div className="studio-section-stack">
            <div className="studio-card">
              <h3>个人名片与站点信息</h3>
              <div className="studio-grid-2">
                <label className="studio-field">
                  <span>中文姓名</span>
                  <input
                    type="text"
                    value={zhCfg.hero?.name || ""}
                    onChange={(e) => updateConfig("i18n-zh.json", (prev) => ({
                      ...prev,
                      hero: { ...prev.hero, name: e.target.value },
                    }))}
                  />
                </label>
                <label className="studio-field">
                  <span>English Name</span>
                  <input
                    type="text"
                    value={heroCfg.name || ""}
                    onChange={(e) => updateMultiConfigs((prev) => ({
                      ...prev,
                      "hero.json": { ...prev["hero.json"], name: e.target.value },
                      "site.json": { ...prev["site.json"], copyrightName: e.target.value },
                    }))}
                  />
                </label>
              </div>

              <div className="studio-grid-2">
                <label className="studio-field">
                  <span>中文头衔</span>
                  <input
                    type="text"
                    value={zhCfg.hero?.title || ""}
                    onChange={(e) => updateConfig("i18n-zh.json", (prev) => ({
                      ...prev,
                      hero: { ...prev.hero, title: e.target.value },
                    }))}
                  />
                </label>
                <label className="studio-field">
                  <span>English Title</span>
                  <input
                    type="text"
                    value={heroCfg.title || ""}
                    onChange={(e) => updateConfig("hero.json", (prev) => ({ ...prev, title: e.target.value }))}
                  />
                </label>
              </div>

              <label className="studio-field">
                <span>浏览器标签页标题 (Site Title)</span>
                <input
                  type="text"
                  value={siteCfg.title || ""}
                  onChange={(e) => updateConfig("site.json", (prev) => ({ ...prev, title: e.target.value }))}
                />
              </label>

              <div className="studio-upload-row">
                <label className="studio-upload-btn">
                  <ImagePlus size={14} strokeWidth={1.8} aria-hidden="true" />
                  <span>更换头像照片</span>
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      try {
                        const res = await handleUploadAsset(file, "src/assets", { maxDimension: 900, quality: 0.88, prefix: "avatar" });
                        updateConfig("hero.json", (prev) => ({ ...prev, profileImage: res.configAssetPath }));
                      } catch (error) {
                        setSaveErrors([error?.message || "头像上传失败，请重试。"]);
                      }
                    }}
                  />
                </label>

                <label className="studio-upload-btn">
                  <FileUp size={14} strokeWidth={1.8} aria-hidden="true" />
                  <span>上传个人简历 PDF</span>
                  <input
                    type="file"
                    accept="application/pdf"
                    hidden
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      try {
                        const res = await handleUploadAsset(file, "src/assets", { prefix: "cv" });
                        updateConfig("hero.json", (prev) => {
                          const existing = prev.primaryLinks || [];
                          const hasPdf = existing.some((item) => item.preview === "pdf");
                          const primaryLinks = hasPdf
                            ? existing.map((item) => {
                              if (item.preview !== "pdf") return item;
                              const rest = { ...item };
                              delete rest.url;
                              return { ...rest, asset: res.configAssetPath };
                            })
                            : [
                              { label: "Curriculum Vitae", asset: res.configAssetPath, preview: "pdf" },
                              ...existing,
                            ];
                          return { ...prev, primaryLinks };
                        });
                      } catch (error) {
                        setSaveErrors([error?.message || "简历 PDF 上传失败，请重试。"]);
                      }
                    }}
                  />
                </label>
              </div>
              <label className="studio-check">
                <input
                  type="checkbox"
                  checked={Boolean((heroCfg.primaryLinks || []).some((item) => item.preview === "pdf"))}
                  onChange={(e) => {
                    const enable = e.target.checked;
                    updateConfig("hero.json", (prev) => {
                      const existing = prev.primaryLinks || [];
                      if (enable) {
                        if (existing.some((item) => item.preview === "pdf")) return prev;
                        return {
                          ...prev,
                          primaryLinks: [
                            { label: "Curriculum Vitae", asset: "assets/cv-mingxi.pdf", preview: "pdf" },
                            ...existing,
                          ],
                        };
                      }
                      return {
                        ...prev,
                        primaryLinks: existing.filter((item) => item.preview !== "pdf"),
                      };
                    });
                  }}
                />
                <span>显示「学术简历 (PDF 预览)」按钮</span>
              </label>
            </div>

            <div className="studio-card">
              <h3>联系方式与学术主页链接</h3>
              <label className="studio-field">
                <span>学术邮箱（显示在一键复制胶囊）</span>
                <input
                  type="email"
                  value={(emailLink?.url || "").replace(/^mailto:/i, "")}
                  onChange={(e) => updateSocialUrl("email", `mailto:${e.target.value.trim()}`)}
                />
              </label>
              <label className="studio-field">
                <span>Google Scholar 链接</span>
                <input
                  type="url"
                  value={scholarLink?.url || ""}
                  onChange={(e) => updateSocialUrl("scholar", e.target.value.trim())}
                />
              </label>
              <div className="studio-grid-2">
                <label className="studio-field">
                  <span>GitHub 链接</span>
                  <input
                    type="url"
                    value={githubLink?.url || ""}
                    onChange={(e) => updateSocialUrl("github", e.target.value.trim())}
                  />
                </label>
                <label className="studio-field">
                  <span>LinkedIn 链接</span>
                  <input
                    type="url"
                    value={linkedinLink?.url || ""}
                    onChange={(e) => updateSocialUrl("linkedin", e.target.value.trim())}
                  />
                </label>
              </div>
            </div>

            <div className="studio-card">
              <div className="studio-card-head">
                <h3>侧边栏个人简介条目</h3>
                <div className="studio-lang-switch">
                  <button type="button" className={editLang === "zh" ? "is-active" : ""} onClick={() => setEditLang("zh")}>中文</button>
                  <button type="button" className={editLang === "en" ? "is-active" : ""} onClick={() => setEditLang("en")}>EN</button>
                </div>
              </div>
              {(editLang === "zh" ? (zhCfg.hero?.descriptions || heroCfg.descriptions) : heroCfg.descriptions).map((desc, idx) => (
                <label className="studio-field" key={`desc-${idx}`}>
                  <span>第 {idx + 1} 行</span>
                  <input
                    type="text"
                    value={desc.text || ""}
                    onChange={(e) => {
                      if (editLang === "zh") {
                        updateMultiConfigs((prev) => {
                          const list = alignZhArray(prev["i18n-zh.json"]?.hero?.descriptions, prev["hero.json"]?.descriptions);
                          list[idx] = { ...(list[idx] || {}), text: e.target.value };
                          return {
                            ...prev,
                            "i18n-zh.json": {
                              ...prev["i18n-zh.json"],
                              hero: { ...(prev["i18n-zh.json"]?.hero || {}), descriptions: list },
                            },
                          };
                        });
                      } else {
                        updateConfig("hero.json", (prev) => {
                          const list = [...prev.descriptions];
                          list[idx] = { ...list[idx], text: e.target.value };
                          return { ...prev, descriptions: list };
                        });
                      }
                    }}
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: ABOUT ==================== */}
        {activeTab === "about" && (
          <div className="studio-section-stack">
            <div className="studio-card">
              <div className="studio-card-head">
                <h3>研究宣言与个人简介</h3>
                <div className="studio-lang-switch">
                  <button type="button" className={editLang === "zh" ? "is-active" : ""} onClick={() => setEditLang("zh")}>中文</button>
                  <button type="button" className={editLang === "en" ? "is-active" : ""} onClick={() => setEditLang("en")}>EN</button>
                </div>
              </div>
              {(() => {
                const target = editLang === "zh" ? (zhCfg.about || aboutCfg) : aboutCfg;
                const updateTarget = (patch) => {
                  if (editLang === "zh") {
                    updateConfig("i18n-zh.json", (prev) => ({ ...prev, about: { ...prev.about, ...patch } }));
                  } else {
                    updateConfig("about.json", (prev) => ({ ...prev, ...patch }));
                  }
                };
                return (
                  <>
                    <label className="studio-field">
                      <span>机构 / 实验室归属</span>
                      <input
                        type="text"
                        value={target.affiliation || ""}
                        onChange={(e) => updateTarget({ affiliation: e.target.value })}
                      />
                    </label>
                    <label className="studio-field">
                      <span>当前状态徽章（如求职 / 招生中）</span>
                      <input
                        type="text"
                        value={target.status || ""}
                        onChange={(e) => updateTarget({ status: e.target.value })}
                      />
                    </label>
                    <label className="studio-field">
                      <span>主宣言标题（用 *斜体* 高亮关键词）</span>
                      <textarea
                        rows={2}
                        value={segmentsToMarkdown(target.headline || [])}
                        onChange={(e) => updateTarget({ headline: markdownToSegments(e.target.value) })}
                      />
                    </label>
                    <label className="studio-field">
                      <span>个人简介正文（支持 **加粗**、[链接](https://...)，空行分段）</span>
                      <textarea
                        rows={6}
                        value={paragraphsToMarkdown(target.paragraphs || [])}
                        onChange={(e) => updateTarget({ paragraphs: markdownToParagraphs(e.target.value) })}
                      />
                    </label>
                    <div className="studio-field">
                      <div className="studio-card-head">
                        <span>研究方向胶囊标签（显示在简介下方，点击可筛选论文）</span>
                        <button
                          type="button"
                          className="studio-secondary-sm"
                          onClick={() => updateMultiConfigs((prev) => {
                            const enList = [...(prev["about.json"]?.pillars || [])];
                            const zhList = alignZhArray(prev["i18n-zh.json"]?.about?.pillars, enList);
                            const nextTag = `Topic ${enList.length + 1}`;
                            return {
                              ...prev,
                              "about.json": {
                                ...prev["about.json"],
                                pillars: [...enList, { label: "New Research Area", tag: nextTag }],
                              },
                              "i18n-zh.json": {
                                ...prev["i18n-zh.json"],
                                about: {
                                  ...(prev["i18n-zh.json"]?.about || {}),
                                  pillars: [...zhList, { label: "新研究方向", tag: nextTag }],
                                },
                              },
                            };
                          })}
                        >
                          <Plus size={13} strokeWidth={2} aria-hidden="true" />
                          <span>添加方向</span>
                        </button>
                      </div>
                      <div className="studio-pillar-list">
                        {(target.pillars || []).map((pillar, idx) => (
                          <div className="studio-pillar-row" key={`pillar-${idx}`}>
                            <input
                              type="text"
                              value={pillar.label || ""}
                              placeholder={editLang === "zh" ? "胶囊显示文字（中文）" : "Capsule label (EN)"}
                              aria-label={editLang === "zh" ? `研究方向 ${idx + 1} 名称` : `Research area ${idx + 1} label`}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (editLang === "zh") {
                                  updateMultiConfigs((prev) => {
                                    const list = alignZhArray(prev["i18n-zh.json"]?.about?.pillars, prev["about.json"]?.pillars);
                                    list[idx] = { ...(list[idx] || {}), label: val };
                                    return {
                                      ...prev,
                                      "i18n-zh.json": {
                                        ...prev["i18n-zh.json"],
                                        about: { ...(prev["i18n-zh.json"]?.about || {}), pillars: list },
                                      },
                                    };
                                  });
                                } else {
                                  updateConfig("about.json", (prev) => {
                                    const list = [...(prev.pillars || [])];
                                    list[idx] = { ...(list[idx] || {}), label: val };
                                    return { ...prev, pillars: list };
                                  });
                                }
                              }}
                            />
                            <input
                              type="text"
                              value={pillar.tag || ""}
                              placeholder="关联论文标签（可选）"
                              aria-label={`研究方向 ${idx + 1} 关联论文标签`}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateMultiConfigs((prev) => {
                                  const enList = [...(prev["about.json"]?.pillars || [])];
                                  if (enList[idx]) enList[idx] = { ...enList[idx], tag: val };
                                  const zhList = alignZhArray(prev["i18n-zh.json"]?.about?.pillars, enList);
                                  if (zhList[idx]) zhList[idx] = { ...zhList[idx], tag: val };
                                  return {
                                    ...prev,
                                    "about.json": { ...prev["about.json"], pillars: enList },
                                    "i18n-zh.json": {
                                      ...prev["i18n-zh.json"],
                                      about: { ...(prev["i18n-zh.json"]?.about || {}), pillars: zhList },
                                    },
                                  };
                                });
                              }}
                            />
                            <button
                              type="button"
                              className="studio-mini-btn is-danger"
                              aria-label={`删除研究方向 ${idx + 1}`}
                              onClick={() => updateMultiConfigs((prev) => {
                                const rawEn = prev["about.json"]?.pillars || [];
                                const rawZh = alignZhArray(prev["i18n-zh.json"]?.about?.pillars, rawEn);
                                const enList = rawEn.filter((_, i) => i !== idx);
                                const zhList = rawZh.filter((_, i) => i !== idx);
                                return {
                                  ...prev,
                                  "about.json": { ...prev["about.json"], pillars: enList },
                                  "i18n-zh.json": {
                                    ...prev["i18n-zh.json"],
                                    about: { ...(prev["i18n-zh.json"]?.about || {}), pillars: zhList },
                                  },
                                };
                              })}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="studio-grid-2">
                      <label className="studio-field">
                        <span>引言名言</span>
                        <input
                          type="text"
                          value={target.quote?.text || ""}
                          onChange={(e) => updateTarget({ quote: { author: "", ...(target.quote || {}), text: e.target.value } })}
                        />
                      </label>
                      <label className="studio-field">
                        <span>引言作者</span>
                        <input
                          type="text"
                          value={target.quote?.author || ""}
                          onChange={(e) => updateTarget({ quote: { text: "", ...(target.quote || {}), author: e.target.value } })}
                        />
                      </label>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: NEWS ==================== */}
        {activeTab === "news" && (
          <div className="studio-section-stack">
            <div className="studio-card">
              <div className="studio-card-head">
                <h3>最新动态 ({newsCfg.length})</h3>
                <div className="studio-card-head-right">
                  <div className="studio-lang-switch">
                    <button type="button" className={editLang === "zh" ? "is-active" : ""} onClick={() => setEditLang("zh")}>中文</button>
                    <button type="button" className={editLang === "en" ? "is-active" : ""} onClick={() => setEditLang("en")}>EN</button>
                  </div>
                  <button
                    type="button"
                    className="studio-primary-sm"
                    onClick={() => updateMultiConfigs((prev) => {
                      const entryEn = { date: currentYearMonth(), segments: [{ text: "New milestone — edit text here." }] };
                      const entryZh = { date: currentYearMonth(), segments: [{ text: "新增一条研究动态，支持 **加粗** 与链接。" }] };
                      const curEn = prev["news.json"] || [];
                      const curZh = alignZhArray(prev["i18n-zh.json"]?.news, curEn);
                      return {
                        ...prev,
                        "news.json": [entryEn, ...curEn],
                        "i18n-zh.json": {
                          ...prev["i18n-zh.json"],
                          news: [entryZh, ...curZh],
                        },
                      };
                    })}
                  >
                    <Plus size={14} strokeWidth={2} aria-hidden="true" />
                    <span>添加动态</span>
                  </button>
                </div>
              </div>
              <p className="studio-hint">支持轻量语法：**加粗**、*斜体*、[链接文字](https://...)</p>
              <div className="studio-list-stack">
                {newsCfg.map((item, idx) => {
                  const zhList = zhCfg.news || newsCfg;
                  const activeItem = editLang === "zh" ? (zhList[idx] || item) : item;
                  return (
                    <div className="studio-news-row" key={`news-${idx}`}>
                      <div className="studio-news-top">
                        <input
                          type="text"
                          className="studio-date-input"
                          value={activeItem.date || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateMultiConfigs((prev) => {
                              const enList = [...(prev["news.json"] || [])];
                              enList[idx] = { ...enList[idx], date: val };
                              const zhArr = alignZhArray(prev["i18n-zh.json"]?.news, enList);
                              if (zhArr[idx]) zhArr[idx] = { ...zhArr[idx], date: val };
                              return {
                                ...prev,
                                "news.json": enList,
                                "i18n-zh.json": { ...prev["i18n-zh.json"], news: zhArr },
                              };
                            });
                          }}
                        />
                        <div className="studio-item-controls">
                          <button
                            type="button"
                            className="studio-mini-btn"
                            disabled={idx === 0}
                            onClick={() => updateMultiConfigs((prev) => {
                              const curEn = prev["news.json"] || [];
                              const curZh = alignZhArray(prev["i18n-zh.json"]?.news, curEn);
                              return {
                                ...prev,
                                "news.json": moveItem(curEn, idx, -1),
                                "i18n-zh.json": {
                                  ...prev["i18n-zh.json"],
                                  news: moveItem(curZh, idx, -1),
                                },
                              };
                            })}
                          >
                            <ChevronUp size={14} />
                          </button>
                          <button
                            type="button"
                            className="studio-mini-btn"
                            disabled={idx === newsCfg.length - 1}
                            onClick={() => updateMultiConfigs((prev) => {
                              const curEn = prev["news.json"] || [];
                              const curZh = alignZhArray(prev["i18n-zh.json"]?.news, curEn);
                              return {
                                ...prev,
                                "news.json": moveItem(curEn, idx, 1),
                                "i18n-zh.json": {
                                  ...prev["i18n-zh.json"],
                                  news: moveItem(curZh, idx, 1),
                                },
                              };
                            })}
                          >
                            <ChevronDown size={14} />
                          </button>
                          <button
                            type="button"
                            className="studio-mini-btn is-danger"
                            onClick={() => updateMultiConfigs((prev) => {
                              const curEn = prev["news.json"] || [];
                              const curZh = alignZhArray(prev["i18n-zh.json"]?.news, curEn);
                              return {
                                ...prev,
                                "news.json": curEn.filter((_, i) => i !== idx),
                                "i18n-zh.json": {
                                  ...prev["i18n-zh.json"],
                                  news: curZh.filter((_, i) => i !== idx),
                                },
                              };
                            })}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={segmentsToMarkdown(activeItem.segments || [])}
                        onChange={(e) => {
                          const segs = markdownToSegments(e.target.value);
                          if (editLang === "zh") {
                            updateMultiConfigs((prev) => {
                              const arr = alignZhArray(prev["i18n-zh.json"]?.news, prev["news.json"]);
                              arr[idx] = { ...(arr[idx] || {}), segments: segs };
                              return {
                                ...prev,
                                "i18n-zh.json": { ...prev["i18n-zh.json"], news: arr },
                              };
                            });
                          } else {
                            updateConfig("news.json", (prev) => {
                              const arr = [...prev];
                              arr[idx] = { ...arr[idx], segments: segs };
                              return arr;
                            });
                          }
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 5: PUBLICATIONS ==================== */}
        {activeTab === "publications" && (
          <div className="studio-section-stack">
            <div className="studio-card">
              <div className="studio-card-head">
                <h3>发表论文 ({pubCfg.length})</h3>
                <div className="studio-card-head-right">
                  <button
                    type="button"
                    className="studio-secondary-sm"
                    onClick={() => {
                      setShowBibtexBox((v) => !v);
                      setBibtexNotice("");
                    }}
                  >
                    <Upload size={13} strokeWidth={1.85} aria-hidden="true" />
                    <span>粘贴 BibTeX 导入</span>
                  </button>
                  <button
                    type="button"
                    className="studio-primary-sm"
                    onClick={() => {
                      const newPaper = {
                        id: `paper-${Date.now().toString(36)}`,
                        title: "New Research Paper Title",
                        image: "assets/publications/placeholder-card.svg",
                        authors: [{ text: heroCfg.name || "Author Name", strong: true }],
                        venue: "Journal / Conference (To be filled)",
                        venueType: "journal",
                        tags: ["Structural Engineering"],
                        link: "/papers/sample-paper.pdf",
                        citation: `${heroCfg.name || "Author"}. "New Research Paper Title." arXiv 2026.`,
                      };
                      updateConfig("publications.json", (prev) => [newPaper, ...(prev || [])]);
                      setExpandedPaperId(newPaper.id);
                    }}
                  >
                    <Plus size={14} strokeWidth={2} aria-hidden="true" />
                    <span>新增论文</span>
                  </button>
                </div>
              </div>

              {showBibtexBox && (
                <div className="studio-bibtex-panel">
                  <label className="studio-field">
                    <span>需要自动加粗的本人姓名（英文）</span>
                    <input
                      type="text"
                      value={bibtexAuthor}
                      placeholder="例如 Mingxi Jiang"
                      onChange={(e) => setBibtexAuthor(e.target.value)}
                    />
                  </label>
                  <label className="studio-field">
                    <span>直接粘贴 Google Scholar / DBLP 导出的 BibTeX（支持多篇）</span>
                    <textarea
                      rows={5}
                      value={bibtexInput}
                      placeholder="@inproceedings{jiang2026example, title={...}, author={...}, booktitle={NeurIPS}, year={2026}}"
                      onChange={(e) => setBibtexInput(e.target.value)}
                    />
                  </label>
                  <div className="studio-bibtex-actions">
                    <button type="button" className="studio-primary-sm" onClick={handleImportBibtex}>
                      解析并导入论文
                    </button>
                    {bibtexNotice && <span className="studio-hint">{bibtexNotice}</span>}
                  </div>
                </div>
              )}
            </div>

            <div className="studio-list-stack">
              {pubCfg.map((paper, idx) => {
                const isOpen = expandedPaperId === paper.id;
                return (
                  <div className="studio-item-card" key={`${paper.id}-${idx}`}>
                    <div className="studio-item-head">
                      <button
                        type="button"
                        className="studio-item-toggle"
                        onClick={() => setExpandedPaperId(isOpen ? null : paper.id)}
                      >
                        <span className="studio-mono-tag">{paper.venue}</span>
                        <span className="studio-item-title">{paper.title}</span>
                      </button>
                      <div className="studio-item-controls">
                        <button
                          type="button"
                          className="studio-mini-btn"
                          disabled={idx === 0}
                          onClick={() => updateConfig("publications.json", (prev) => moveItem(prev, idx, -1))}
                        >
                          <ChevronUp size={14} />
                        </button>
                        <button
                          type="button"
                          className="studio-mini-btn"
                          disabled={idx === pubCfg.length - 1}
                          onClick={() => updateConfig("publications.json", (prev) => moveItem(prev, idx, 1))}
                        >
                          <ChevronDown size={14} />
                        </button>
                        <button
                          type="button"
                          className="studio-mini-btn is-danger"
                          onClick={() => {
                            if (expandedPaperId === paper.id) setExpandedPaperId(null);
                            updateConfig("publications.json", (prev) => prev.filter((_, i) => i !== idx));
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="studio-item-body">
                        <label className="studio-field">
                          <span>论文标题</span>
                          <input
                            type="text"
                            value={paper.title || ""}
                            onChange={(e) => updateConfig("publications.json", (prev) => {
                              const arr = [...prev];
                              arr[idx] = { ...arr[idx], title: e.target.value };
                              return arr;
                            })}
                          />
                        </label>
                        <label className="studio-field">
                          <span>作者列表（用 **姓名** 加粗自己）</span>
                          <input
                            type="text"
                            value={segmentsToMarkdown(paper.authors || [])}
                            onChange={(e) => updateConfig("publications.json", (prev) => {
                              const arr = [...prev];
                              arr[idx] = { ...arr[idx], authors: markdownToSegments(e.target.value) };
                              return arr;
                            })}
                          />
                        </label>
                        <div className="studio-grid-3">
                          <label className="studio-field">
                            <span>发表会议 / 期刊</span>
                            <input
                              type="text"
                              value={paper.venue || ""}
                              onChange={(e) => updateConfig("publications.json", (prev) => {
                                const arr = [...prev];
                                arr[idx] = { ...arr[idx], venue: e.target.value };
                                return arr;
                              })}
                            />
                          </label>
                          <label className="studio-field">
                            <span>类型</span>
                            <select
                              value={paper.venueType || "conference"}
                              onChange={(e) => updateConfig("publications.json", (prev) => {
                                const arr = [...prev];
                                arr[idx] = { ...arr[idx], venueType: e.target.value };
                                return arr;
                              })}
                            >
                              <option value="conference">conference</option>
                              <option value="journal">journal</option>
                              <option value="preprint">preprint</option>
                              <option value="workshop">workshop</option>
                            </select>
                          </label>
                          <label className="studio-field">
                            <span>分级徽章（可选）</span>
                            <input
                              type="text"
                              value={paper.ccf || ""}
                              placeholder="CCF-A"
                              onChange={(e) => updateConfig("publications.json", (prev) => {
                                const arr = [...prev];
                                const nextPaper = { ...arr[idx] };
                                if (e.target.value.trim()) nextPaper.ccf = e.target.value.trim();
                                else delete nextPaper.ccf;
                                arr[idx] = nextPaper;
                                return arr;
                              })}
                            />
                          </label>
                        </div>

                        <label className="studio-field">
                          <span>一句话亮点总结（英文）</span>
                          <input
                            type="text"
                            value={paper.summary || ""}
                            onChange={(e) => updateConfig("publications.json", (prev) => {
                              const arr = [...prev];
                              const nextPaper = { ...arr[idx] };
                              if (e.target.value.trim()) nextPaper.summary = e.target.value;
                              else delete nextPaper.summary;
                              arr[idx] = nextPaper;
                              return arr;
                            })}
                          />
                        </label>
                        <label className="studio-field">
                          <span>一句话亮点总结（中文）</span>
                          <input
                            type="text"
                            value={zhCfg.publications?.[paper.id]?.summary || ""}
                            onChange={(e) => updateConfig("i18n-zh.json", (prev) => ({
                              ...prev,
                              publications: {
                                ...(prev.publications || {}),
                                [paper.id]: {
                                  ...(prev.publications?.[paper.id] || {}),
                                  summary: e.target.value,
                                },
                              },
                            }))}
                          />
                        </label>

                        <label className="studio-field">
                          <span>研究标签（英文逗号分隔）</span>
                          <input
                            type="text"
                            value={(paper.tags || []).join(", ")}
                            onChange={(e) => updateConfig("publications.json", (prev) => {
                              const arr = [...prev];
                              arr[idx] = {
                                ...arr[idx],
                                tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean),
                              };
                              return arr;
                            })}
                          />
                        </label>

                        <div className="studio-grid-2">
                          <label className="studio-field">
                            <span>论文链接 (PDF / arXiv)</span>
                            <input
                              type="text"
                              value={paper.link || ""}
                              onChange={(e) => updateConfig("publications.json", (prev) => {
                                const arr = [...prev];
                                arr[idx] = { ...arr[idx], link: e.target.value.trim() };
                                return arr;
                              })}
                            />
                          </label>
                          <label className="studio-field">
                            <span>代码链接（可选）</span>
                            <input
                              type="text"
                              value={paper.code || ""}
                              onChange={(e) => updateConfig("publications.json", (prev) => {
                                const arr = [...prev];
                                const nextPaper = { ...arr[idx] };
                                if (e.target.value.trim()) nextPaper.code = e.target.value.trim();
                                else delete nextPaper.code;
                                arr[idx] = nextPaper;
                                return arr;
                              })}
                            />
                          </label>
                        </div>

                        <div className="studio-grid-2">
                          <label className="studio-field">
                            <span>项目主页链接（可选）</span>
                            <input
                              type="text"
                              value={paper.project || ""}
                              placeholder="https://..."
                              onChange={(e) => updateConfig("publications.json", (prev) => {
                                const arr = [...prev];
                                const nextPaper = { ...arr[idx] };
                                if (e.target.value.trim()) nextPaper.project = e.target.value.trim();
                                else delete nextPaper.project;
                                arr[idx] = nextPaper;
                                return arr;
                              })}
                            />
                          </label>
                          <label className="studio-field">
                            <span>在线阅读 PDF 链接（可选，需 https://）</span>
                            <input
                              type="text"
                              value={paper.pdfUrl || ""}
                              placeholder="https://arxiv.org/pdf/..."
                              onChange={(e) => updateConfig("publications.json", (prev) => {
                                const arr = [...prev];
                                const nextPaper = { ...arr[idx] };
                                if (e.target.value.trim()) nextPaper.pdfUrl = e.target.value.trim();
                                else delete nextPaper.pdfUrl;
                                arr[idx] = nextPaper;
                                return arr;
                              })}
                            />
                          </label>
                        </div>

                        <div className="studio-upload-row">
                          <label className="studio-upload-btn">
                            <ImagePlus size={14} strokeWidth={1.8} aria-hidden="true" />
                            <span>替换论文封面图</span>
                            <input
                              type="file"
                              accept="image/*,.svg"
                              hidden
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = "";
                                if (!file) return;
                                try {
                                  const res = await handleUploadAsset(file, "src/assets/publications", {
                                    maxDimension: 1200,
                                    quality: 0.88,
                                    prefix: paper.id,
                                  });
                                  updateConfig("publications.json", (prev) => {
                                    const arr = [...prev];
                                    if (!arr[idx]) return prev;
                                    arr[idx] = { ...arr[idx], image: res.configAssetPath };
                                    return arr;
                                  });
                                } catch (error) {
                                  setSaveErrors([error?.message || "论文封面图上传失败，请重试。"]);
                                }
                              }}
                            />
                          </label>
                          <label className="studio-upload-btn">
                            <FileUp size={14} strokeWidth={1.8} aria-hidden="true" />
                            <span>上传论文 PDF</span>
                            <input
                              type="file"
                              accept="application/pdf"
                              hidden
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = "";
                                if (!file) return;
                                try {
                                  const res = await handleUploadAsset(file, "public/papers", { prefix: paper.id });
                                  updateConfig("publications.json", (prev) => {
                                    const arr = [...prev];
                                    if (!arr[idx]) return prev;
                                    const nextPaper = { ...arr[idx], link: res.configAssetPath };
                                    delete nextPaper.pdfUrl;
                                    arr[idx] = nextPaper;
                                    return arr;
                                  });
                                } catch (error) {
                                  setSaveErrors([error?.message || "论文 PDF 上传失败，请重试。"]);
                                }
                              }}
                            />
                          </label>
                        </div>

                        <label className="studio-field">
                          <span>引用文本 (Cite)</span>
                          <textarea
                            rows={4}
                            value={paper.citation || ""}
                            onChange={(e) => updateConfig("publications.json", (prev) => {
                              const arr = [...prev];
                              arr[idx] = { ...arr[idx], citation: e.target.value };
                              return arr;
                            })}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 6: CV (EXPERIENCE / EDU / AWARDS) ==================== */}
        {activeTab === "cv" && (
          <div className="studio-section-stack">
            <div className="studio-card">
              <div className="studio-card-head">
                <h3>科研与工作经历 ({expCfg.length})</h3>
                <div className="studio-card-head-right">
                  <div className="studio-lang-switch">
                    <button type="button" className={editLang === "zh" ? "is-active" : ""} onClick={() => setEditLang("zh")}>中文</button>
                    <button type="button" className={editLang === "en" ? "is-active" : ""} onClick={() => setEditLang("en")}>EN</button>
                  </div>
                  <button
                    type="button"
                    className="studio-primary-sm"
                    onClick={() => updateMultiConfigs((prev) => {
                      const entryEn = {
                        organization: "Research Group (To be filled)",
                        logo: prev["experience.json"]?.[0]?.logo || "assets/orgs/lab-vision.svg",
                        period: "To be filled",
                        location: "To be filled",
                        role: "Role (To be filled)",
                        details: [{ label: "Overview:", text: "Describe your core contribution here." }],
                      };
                      const entryZh = {
                        organization: "科研课题组（待填写）",
                        period: "待填写",
                        location: "待填写",
                        role: "职位 / 角色（待填写）",
                        details: [{ label: "内容概述：", text: "在这里填写主要工作与成果。" }],
                      };
                      const curEn = prev["experience.json"] || [];
                      const curZh = alignZhArray(prev["i18n-zh.json"]?.experience, curEn);
                      return {
                        ...prev,
                        "experience.json": [entryEn, ...curEn],
                        "i18n-zh.json": {
                          ...prev["i18n-zh.json"],
                          experience: [entryZh, ...curZh],
                        },
                      };
                    })}
                  >
                    <Plus size={14} strokeWidth={2} />
                    <span>新增经历</span>
                  </button>
                </div>
              </div>
              {expCfg.map((exp, idx) => {
                const zhExpList = zhCfg.experience || expCfg;
                const activeExp = editLang === "zh" ? (zhExpList[idx] || exp) : exp;
                const updateExpField = (patch) => {
                  if (editLang === "zh") {
                    updateMultiConfigs((prev) => {
                      const arr = alignZhArray(prev["i18n-zh.json"]?.experience, prev["experience.json"]);
                      arr[idx] = { ...(arr[idx] || exp), ...patch };
                      return {
                        ...prev,
                        "i18n-zh.json": { ...prev["i18n-zh.json"], experience: arr },
                      };
                    });
                  } else {
                    updateConfig("experience.json", (prev) => {
                      const arr = [...prev];
                      arr[idx] = { ...arr[idx], ...patch };
                      return arr;
                    });
                  }
                };
                return (
                  <div className="studio-sub-card" key={`exp-${idx}`}>
                    <div className="studio-item-head">
                      <strong>{activeExp.organization}</strong>
                      <button
                        type="button"
                        className="studio-mini-btn is-danger"
                        onClick={() => updateMultiConfigs((prev) => {
                          const curEn = prev["experience.json"] || [];
                          const curZh = alignZhArray(prev["i18n-zh.json"]?.experience, curEn);
                          return {
                            ...prev,
                            "experience.json": curEn.filter((_, i) => i !== idx),
                            "i18n-zh.json": {
                              ...prev["i18n-zh.json"],
                              experience: curZh.filter((_, i) => i !== idx),
                            },
                          };
                        })}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="studio-grid-2">
                      <label className="studio-field">
                        <span>机构名称</span>
                        <input
                          type="text"
                          value={activeExp.organization || ""}
                          onChange={(e) => updateExpField({ organization: e.target.value })}
                        />
                      </label>
                      <label className="studio-field">
                        <span>时间段</span>
                        <input
                          type="text"
                          value={activeExp.period || ""}
                          onChange={(e) => updateExpField({ period: e.target.value })}
                        />
                      </label>
                    </div>
                    <div className="studio-grid-2">
                      <label className="studio-field">
                        <span>职位</span>
                        <input
                          type="text"
                          value={activeExp.role || ""}
                          onChange={(e) => updateExpField({ role: e.target.value })}
                        />
                      </label>
                      <label className="studio-field">
                        <span>地点</span>
                        <input
                          type="text"
                          value={activeExp.location || ""}
                          onChange={(e) => updateExpField({ location: e.target.value })}
                        />
                      </label>
                    </div>
                    <label className="studio-field">
                      <span>主要内容</span>
                      <textarea
                        rows={2}
                        value={activeExp.details?.[0]?.text || ""}
                        onChange={(e) => {
                          const existing = activeExp.details?.length
                            ? [...activeExp.details]
                            : [{ label: editLang === "zh" ? "内容概述：" : "Overview:", text: "" }];
                          existing[0] = { ...existing[0], text: e.target.value };
                          updateExpField({ details: existing });
                        }}
                      />
                    </label>
                    <div className="studio-upload-row">
                      <label className="studio-upload-btn studio-upload-inline">
                        <ImagePlus size={14} strokeWidth={1.8} />
                        <span>更换机构图标</span>
                        <input
                          type="file"
                          accept="image/*,.svg"
                          hidden
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (!file) return;
                            try {
                              const res = await handleUploadAsset(file, "src/assets/orgs", {
                                maxDimension: 256,
                                quality: 0.9,
                                prefix: "org",
                              });
                              updateConfig("experience.json", (prev) => {
                                const arr = [...prev];
                                if (!arr[idx]) return prev;
                                arr[idx] = { ...arr[idx], logo: res.configAssetPath };
                                return arr;
                              });
                            } catch (error) {
                              setSaveErrors([error?.message || "机构图标上传失败，请重试。"]);
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="studio-card">
              <div className="studio-card-head">
                <h3>教育背景 ({(eduCfg.items || []).length})</h3>
                <div className="studio-card-head-right">
                  <div className="studio-lang-switch">
                    <button type="button" className={editLang === "zh" ? "is-active" : ""} onClick={() => setEditLang("zh")}>中文</button>
                    <button type="button" className={editLang === "en" ? "is-active" : ""} onClick={() => setEditLang("en")}>EN</button>
                  </div>
                  <label className="studio-check">
                    <input
                      type="checkbox"
                      checked={Boolean(eduCfg.enabled)}
                      onChange={(e) => updateConfig("education.json", (prev) => ({ ...prev, enabled: e.target.checked }))}
                    />
                    <span>显示</span>
                  </label>
                  <button
                    type="button"
                    className="studio-secondary-sm"
                    onClick={() => updateMultiConfigs((prev) => {
                      const entryEn = {
                        institution: "University Name",
                        degree: "M.S. / B.Eng.",
                        field: "",
                        period: "",
                        location: "",
                        description: "",
                      };
                      const entryZh = {
                        institution: "学校名称",
                        degree: "学位名称",
                        field: "",
                        period: "",
                        location: "",
                        description: "",
                      };
                      const curEn = prev["education.json"]?.items || [];
                      const curZh = alignZhArray(prev["i18n-zh.json"]?.education, curEn);
                      return {
                        ...prev,
                        "education.json": { ...(prev["education.json"] || { enabled: false }), items: [entryEn, ...curEn] },
                        "i18n-zh.json": { ...prev["i18n-zh.json"], education: [entryZh, ...curZh] },
                      };
                    })}
                  >
                    <Plus size={13} />
                    <span>添加</span>
                  </button>
                </div>
              </div>
              {(eduCfg.items || []).map((item, idx) => {
                const zhEduList = zhCfg.education || eduCfg.items || [];
                const activeEdu = editLang === "zh" ? { ...item, ...(zhEduList[idx] || {}) } : item;
                const updateEduField = (patch) => {
                  if (editLang === "zh") {
                    updateMultiConfigs((prev) => {
                      const arr = alignZhArray(prev["i18n-zh.json"]?.education, prev["education.json"]?.items);
                      arr[idx] = { ...(arr[idx] || item), ...patch };
                      return {
                        ...prev,
                        "i18n-zh.json": { ...prev["i18n-zh.json"], education: arr },
                      };
                    });
                  } else {
                    updateConfig("education.json", (prev) => {
                      const items = [...(prev.items || [])];
                      items[idx] = { ...items[idx], ...patch };
                      return { ...prev, items };
                    });
                  }
                };
                return (
                  <div className="studio-sub-card" key={`edu-${idx}`}>
                    <div className="studio-item-head">
                      <strong>{activeEdu.institution || "未命名学校"}</strong>
                      <button
                        type="button"
                        className="studio-mini-btn is-danger"
                        onClick={() => updateMultiConfigs((prev) => {
                          const curEn = prev["education.json"]?.items || [];
                          const curZh = alignZhArray(prev["i18n-zh.json"]?.education, curEn);
                          return {
                            ...prev,
                            "education.json": { ...prev["education.json"], items: curEn.filter((_, i) => i !== idx) },
                            "i18n-zh.json": { ...prev["i18n-zh.json"], education: curZh.filter((_, i) => i !== idx) },
                          };
                        })}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="studio-grid-2">
                      <label className="studio-field">
                        <span>学校</span>
                        <input
                          type="text"
                          value={activeEdu.institution || ""}
                          onChange={(e) => updateEduField({ institution: e.target.value })}
                        />
                      </label>
                      <label className="studio-field">
                        <span>学位</span>
                        <input
                          type="text"
                          value={activeEdu.degree || ""}
                          onChange={(e) => updateEduField({ degree: e.target.value })}
                        />
                      </label>
                    </div>
                    <div className="studio-grid-2">
                      <label className="studio-field">
                        <span>学院 / 专业（可选）</span>
                        <input
                          type="text"
                          value={activeEdu.field || ""}
                          onChange={(e) => updateEduField({ field: e.target.value })}
                        />
                      </label>
                      <label className="studio-field">
                        <span>起止时间（可选）</span>
                        <input
                          type="text"
                          value={activeEdu.period || ""}
                          onChange={(e) => updateEduField({ period: e.target.value })}
                        />
                      </label>
                    </div>
                    <div className="studio-grid-2">
                      <label className="studio-field">
                        <span>地点（可选）</span>
                        <input
                          type="text"
                          value={activeEdu.location || ""}
                          onChange={(e) => updateEduField({ location: e.target.value })}
                        />
                      </label>
                      <label className="studio-field">
                        <span>补充说明（可选）</span>
                        <input
                          type="text"
                          value={activeEdu.description || ""}
                          onChange={(e) => updateEduField({ description: e.target.value })}
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="studio-card">
              <div className="studio-card-head">
                <h3>荣誉与奖项 ({(awardsCfg.items || []).length})</h3>
                <div className="studio-card-head-right">
                  <div className="studio-lang-switch">
                    <button type="button" className={editLang === "zh" ? "is-active" : ""} onClick={() => setEditLang("zh")}>中文</button>
                    <button type="button" className={editLang === "en" ? "is-active" : ""} onClick={() => setEditLang("en")}>EN</button>
                  </div>
                  <label className="studio-check">
                    <input
                      type="checkbox"
                      checked={Boolean(awardsCfg.enabled)}
                      onChange={(e) => updateConfig("awards.json", (prev) => ({ ...prev, enabled: e.target.checked }))}
                    />
                    <span>显示</span>
                  </label>
                  <button
                    type="button"
                    className="studio-secondary-sm"
                    onClick={() => updateMultiConfigs((prev) => {
                      const entryEn = { title: "Award Title", organization: "", year: "2026", description: "" };
                      const entryZh = { title: "奖项名称", organization: "", year: "2026", description: "" };
                      const curEn = prev["awards.json"]?.items || [];
                      const curZh = alignZhArray(prev["i18n-zh.json"]?.awards, curEn);
                      return {
                        ...prev,
                        "awards.json": { ...(prev["awards.json"] || { enabled: true }), items: [entryEn, ...curEn] },
                        "i18n-zh.json": { ...prev["i18n-zh.json"], awards: [entryZh, ...curZh] },
                      };
                    })}
                  >
                    <Plus size={13} />
                    <span>添加</span>
                  </button>
                </div>
              </div>
              {(awardsCfg.items || []).map((item, idx) => {
                const zhAwardsList = zhCfg.awards || awardsCfg.items || [];
                const activeAward = editLang === "zh" ? { ...item, ...(zhAwardsList[idx] || {}) } : item;
                const updateAwardField = (patch) => {
                  if (editLang === "zh") {
                    updateMultiConfigs((prev) => {
                      const zhArr = alignZhArray(prev["i18n-zh.json"]?.awards, prev["awards.json"]?.items);
                      const prevZhItem = zhArr[idx] || item;
                      zhArr[idx] = { ...prevZhItem, ...patch };
                      const next = {
                        ...prev,
                        "i18n-zh.json": { ...prev["i18n-zh.json"], awards: zhArr },
                      };
                      if ("year" in patch) {
                        const enItems = [...(prev["awards.json"]?.items || [])];
                        if (enItems[idx]) enItems[idx] = { ...enItems[idx], year: patch.year };
                        next["awards.json"] = { ...prev["awards.json"], items: enItems };
                      }
                      return next;
                    });
                  } else {
                    updateMultiConfigs((prev) => {
                      const enItems = [...(prev["awards.json"]?.items || [])];
                      enItems[idx] = { ...enItems[idx], ...patch };
                      const next = {
                        ...prev,
                        "awards.json": { ...prev["awards.json"], items: enItems },
                      };
                      if ("year" in patch) {
                        const zhArr = alignZhArray(prev["i18n-zh.json"]?.awards, enItems);
                        if (zhArr[idx]) zhArr[idx] = { ...zhArr[idx], year: patch.year };
                        next["i18n-zh.json"] = { ...prev["i18n-zh.json"], awards: zhArr };
                      }
                      return next;
                    });
                  }
                };
                return (
                  <div className="studio-sub-card" key={`award-${idx}`}>
                    <div className="studio-item-head">
                      <strong>{activeAward.title || "未命名奖项"}</strong>
                      <button
                        type="button"
                        className="studio-mini-btn is-danger"
                        onClick={() => updateMultiConfigs((prev) => {
                          const curEn = prev["awards.json"]?.items || [];
                          const curZh = alignZhArray(prev["i18n-zh.json"]?.awards, curEn);
                          return {
                            ...prev,
                            "awards.json": { ...prev["awards.json"], items: curEn.filter((_, i) => i !== idx) },
                            "i18n-zh.json": { ...prev["i18n-zh.json"], awards: curZh.filter((_, i) => i !== idx) },
                          };
                        })}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="studio-grid-2">
                      <label className="studio-field">
                        <span>奖项名称</span>
                        <input
                          type="text"
                          value={activeAward.title || ""}
                          onChange={(e) => updateAwardField({ title: e.target.value })}
                        />
                      </label>
                      <label className="studio-field">
                        <span>获奖时间</span>
                        <input
                          type="text"
                          value={activeAward.year || ""}
                          onChange={(e) => updateAwardField({ year: e.target.value })}
                        />
                      </label>
                    </div>
                    <div className="studio-grid-2">
                      <label className="studio-field">
                        <span>颁发机构 / 级别（可选）</span>
                        <input
                          type="text"
                          value={activeAward.organization || ""}
                          onChange={(e) => updateAwardField({ organization: e.target.value })}
                        />
                      </label>
                      <label className="studio-field">
                        <span>补充说明（可选）</span>
                        <input
                          type="text"
                          value={activeAward.description || ""}
                          onChange={(e) => updateAwardField({ description: e.target.value })}
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 7: PROJECTS & SERVICE ==================== */}
        {activeTab === "projects" && (
          <div className="studio-section-stack">
            <div className="studio-card">
              <div className="studio-card-head">
                <h3>精选项目 ({projCfg.length})</h3>
                <div className="studio-card-head-right">
                  <div className="studio-lang-switch">
                    <button type="button" className={editLang === "zh" ? "is-active" : ""} onClick={() => setEditLang("zh")}>中文</button>
                    <button type="button" className={editLang === "en" ? "is-active" : ""} onClick={() => setEditLang("en")}>EN</button>
                  </div>
                  <button
                    type="button"
                    className="studio-primary-sm"
                    onClick={() => updateMultiConfigs((prev) => {
                      const entryEn = {
                        title: "New Research / Engineering Project",
                        image: prev["projects.json"]?.[0]?.image || "assets/publications/placeholder-card.svg",
                        meta: "Embodied AI & Robotics",
                        text: "Short description of the project.",
                        note: "To be filled",
                        action: "github",
                        link: "https://github.com/MingxiJiang",
                      };
                      const entryZh = {
                        title: "新增科研 / 工程项目",
                        meta: "具身智能与机器人",
                        text: "在这里填写项目简介与成果。",
                        note: "待填写",
                      };
                      const curEn = prev["projects.json"] || [];
                      const curZh = alignZhArray(prev["i18n-zh.json"]?.projects, curEn);
                      return {
                        ...prev,
                        "projects.json": [entryEn, ...curEn],
                        "i18n-zh.json": {
                          ...prev["i18n-zh.json"],
                          projects: [entryZh, ...curZh],
                        },
                      };
                    })}
                  >
                    <Plus size={14} strokeWidth={2} />
                    <span>新增项目</span>
                  </button>
                </div>
              </div>
              {projCfg.map((proj, idx) => {
                const zhProjList = zhCfg.projects || projCfg;
                const activeProj = editLang === "zh" ? { ...proj, ...(zhProjList[idx] || {}) } : proj;
                const updateProjText = (patch) => {
                  if (editLang === "zh") {
                    updateMultiConfigs((prev) => {
                      const arr = alignZhArray(prev["i18n-zh.json"]?.projects, prev["projects.json"]);
                      arr[idx] = { ...(arr[idx] || {}), ...patch };
                      return {
                        ...prev,
                        "i18n-zh.json": { ...prev["i18n-zh.json"], projects: arr },
                      };
                    });
                  } else {
                    updateConfig("projects.json", (prev) => {
                      const arr = [...prev];
                      arr[idx] = { ...arr[idx], ...patch };
                      return arr;
                    });
                  }
                };
                return (
                  <div className="studio-sub-card" key={`proj-${idx}`}>
                    <div className="studio-item-head">
                      <strong>{activeProj.title}</strong>
                      <button
                        type="button"
                        className="studio-mini-btn is-danger"
                        onClick={() => updateMultiConfigs((prev) => {
                          const curEn = prev["projects.json"] || [];
                          const curZh = alignZhArray(prev["i18n-zh.json"]?.projects, curEn);
                          return {
                            ...prev,
                            "projects.json": curEn.filter((_, i) => i !== idx),
                            "i18n-zh.json": {
                              ...prev["i18n-zh.json"],
                              projects: curZh.filter((_, i) => i !== idx),
                            },
                          };
                        })}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <label className="studio-field">
                      <span>项目名称</span>
                      <input
                        type="text"
                        value={activeProj.title || ""}
                        onChange={(e) => updateProjText({ title: e.target.value })}
                      />
                    </label>
                    <div className="studio-grid-2">
                      <label className="studio-field">
                        <span>分类标签</span>
                        <input
                          type="text"
                          value={activeProj.meta || ""}
                          onChange={(e) => updateProjText({ meta: e.target.value })}
                        />
                      </label>
                      <label className="studio-field">
                        <span>补充角标（可选）</span>
                        <input
                          type="text"
                          value={activeProj.note || ""}
                          onChange={(e) => updateProjText({ note: e.target.value })}
                        />
                      </label>
                    </div>
                    <label className="studio-field">
                      <span>项目简介</span>
                      <textarea
                        rows={2}
                        value={activeProj.text || ""}
                        onChange={(e) => updateProjText({ text: e.target.value })}
                      />
                    </label>
                    <div className="studio-grid-2">
                      <label className="studio-field">
                        <span>项目链接 (GitHub / Demo)</span>
                        <input
                          type="text"
                          value={proj.link || ""}
                          onChange={(e) => updateConfig("projects.json", (prev) => {
                            const arr = [...prev];
                            const copy = { ...arr[idx] };
                            if (e.target.value.trim()) copy.link = e.target.value.trim();
                            else delete copy.link;
                            arr[idx] = copy;
                            return arr;
                          })}
                        />
                      </label>
                      <label className="studio-field">
                        <span>项目主页链接（可选）</span>
                        <input
                          type="text"
                          value={proj.homepage || ""}
                          placeholder="https://..."
                          onChange={(e) => updateConfig("projects.json", (prev) => {
                            const arr = [...prev];
                            const copy = { ...arr[idx] };
                            if (e.target.value.trim()) copy.homepage = e.target.value.trim();
                            else delete copy.homepage;
                            arr[idx] = copy;
                            return arr;
                          })}
                        />
                      </label>
                    </div>
                    <div className="studio-upload-row">
                      <label className="studio-upload-btn studio-upload-inline">
                        <ImagePlus size={14} strokeWidth={1.8} />
                        <span>替换封面图</span>
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (!file) return;
                            try {
                              const res = await handleUploadAsset(file, "src/assets/projects", {
                                maxDimension: 1200,
                                quality: 0.86,
                                prefix: "proj",
                              });
                              updateConfig("projects.json", (prev) => {
                                const arr = [...prev];
                                if (!arr[idx]) return prev;
                                arr[idx] = { ...arr[idx], image: res.configAssetPath };
                                return arr;
                              });
                            } catch (error) {
                              setSaveErrors([error?.message || "项目封面图上传失败，请重试。"]);
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="studio-card">
              <div className="studio-card-head">
                <h3>学术服务与教学</h3>
                <div className="studio-card-head-right">
                  <div className="studio-lang-switch">
                    <button type="button" className={editLang === "zh" ? "is-active" : ""} onClick={() => setEditLang("zh")}>中文</button>
                    <button type="button" className={editLang === "en" ? "is-active" : ""} onClick={() => setEditLang("en")}>EN</button>
                  </div>
                  <label className="studio-check">
                    <input
                      type="checkbox"
                      checked={serviceCfg.enabled !== false}
                      onChange={(e) => updateConfig("service.json", (prev) => ({ ...prev, enabled: e.target.checked }))}
                    />
                    <span>显示</span>
                  </label>
                </div>
              </div>
              <label className="studio-field">
                <span>审稿会议与期刊（英文逗号分隔）</span>
                <input
                  type="text"
                  value={(serviceCfg.reviewing?.venues || []).join(", ")}
                  onChange={(e) => updateConfig("service.json", (prev) => ({
                    ...prev,
                    reviewing: {
                      ...(prev?.reviewing || {}),
                      venues: e.target.value.split(",").map((v) => v.trim()).filter(Boolean),
                    },
                  }))}
                />
              </label>
              <label className="studio-field">
                <span>{editLang === "zh" ? "审稿简介（中文）" : "Reviewing Summary (EN)"}</span>
                <textarea
                  rows={2}
                  value={serviceCfg.reviewing?.summary?.[editLang] || ""}
                  onChange={(e) => updateConfig("service.json", (prev) => ({
                    ...prev,
                    reviewing: {
                      ...(prev?.reviewing || {}),
                      summary: { ...(prev?.reviewing?.summary || {}), [editLang]: e.target.value },
                    },
                  }))}
                />
              </label>
            </div>
          </div>
        )}

        {/* ==================== TAB 8: THEME & OWNER PUBLISH ==================== */}
        {activeTab === "publish" && (
          <div className="studio-section-stack">
            <div className="studio-card">
              <h3>主题配色（实时生效）</h3>
              <div className="studio-swatch-grid">
                {THEME_PRESETS.map((preset) => {
                  const active = (themeCfg["--theme-color"] || "").toLowerCase() === preset.hex.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`studio-swatch-btn${active ? " is-active" : ""}`}
                      onClick={() => updateConfig("theme.jsonc", () => deriveThemeFromHex(preset.hex))}
                    >
                      <span className="studio-swatch-dot" style={{ backgroundColor: preset.hex }} />
                      <span>{preset.nameZh}</span>
                    </button>
                  );
                })}
              </div>
              <label className="studio-color-row">
                <span>自定义主题主色</span>
                <div className="studio-color-picker">
                  <input
                    type="color"
                    value={themeCfg["--theme-color"] || "#3f4a8a"}
                    onChange={(e) => updateConfig("theme.jsonc", () => deriveThemeFromHex(e.target.value))}
                  />
                  <code>{themeCfg["--theme-color"] || "#3f4a8a"}</code>
                </div>
              </label>
            </div>

            {localApiAvailable && (
              <div className="studio-card studio-local-banner">
                <div className="studio-banner-row">
                  <CheckCircle2 size={16} strokeWidth={1.9} aria-hidden="true" />
                  <div>
                    <strong>本地开发模式已就绪</strong>
                    <p>在 127.0.0.1 预览时，点击底部保存会直接通过本地安全接口写入 `config/` 和 `src/assets/`。</p>
                  </div>
                </div>
                <div className="studio-mode-switch">
                  <button
                    type="button"
                    className={effectiveSaveMode === "local" ? "is-active" : ""}
                    onClick={() => setPublishTarget("auto")}
                  >
                    保存到本地项目
                  </button>
                  <button
                    type="button"
                    className={effectiveSaveMode === "github" ? "is-active" : ""}
                    onClick={() => setPublishTarget("github")}
                  >
                    直接发布到 GitHub
                  </button>
                </div>
              </div>
            )}

            <div className="studio-card">
              <div className="studio-card-head">
                <h3>
                  <Github size={15} strokeWidth={1.85} aria-hidden="true" />
                  <span>站长专属 GitHub 发布认证</span>
                </h3>
                {ghVerified && (
                  <button type="button" className="studio-mini-text-btn" onClick={handleDisconnectGithub}>
                    <LogOut size={13} />
                    <span>退出</span>
                  </button>
                )}
              </div>

              <p className="studio-hint">
                网站公开发布后，只有持有你本人仓库 Fine-Grained Token（且 GitHub API 验证具备 push 写入权限）的设备才能提交修改；访客完全无法改动任何内容。
              </p>

              {ghVerified && (
                <div className="studio-verified-box">
                  <ShieldCheck size={16} strokeWidth={1.9} aria-hidden="true" />
                  <div className="studio-verified-copy">
                    <strong>已验证站长身份：@{ghVerified.login}</strong>
                    <span>目标仓库：{ghVerified.fullName} ({ghBranch})</span>
                  </div>
                  <button
                    type="button"
                    className="studio-secondary-sm"
                    disabled={ghVerifying}
                    onClick={handlePullRemoteConfigs}
                  >
                    <RefreshCw size={13} />
                    <span>拉取远端最新</span>
                  </button>
                </div>
              )}

              <div className="studio-grid-2">
                <label className="studio-field">
                  <span>GitHub 仓库 (owner/repo)</span>
                  <input
                    type="text"
                    value={ghRepoSlug}
                    placeholder="yourname/yourname.github.io"
                    onChange={(e) => {
                      const nextSlug = e.target.value;
                      setGhRepoSlug(nextSlug);
                      setGhAuthError("");
                      if (ghVerified && nextSlug.trim() !== ghVerified.fullName) {
                        setGhVerified(null);
                      }
                    }}
                  />
                </label>
                <label className="studio-field">
                  <span>部署分支</span>
                  <input
                    type="text"
                    value={ghBranch}
                    placeholder="main"
                    onChange={(e) => setGhBranch(e.target.value)}
                  />
                </label>
              </div>

              <label className="studio-field">
                <span>Fine-Grained Personal Access Token</span>
                <input
                  type="password"
                  value={ghToken}
                  placeholder="github_pat_..."
                  autoComplete="off"
                  onChange={(e) => {
                    setGhToken(e.target.value);
                    setGhAuthError("");
                    if (ghVerified) setGhVerified(null);
                  }}
                />
              </label>

              <label className="studio-check">
                <input
                  type="checkbox"
                  checked={ghRemember}
                  onChange={(e) => setGhRemember(e.target.checked)}
                />
                <span>在此个人设备记住 Token（不勾选则关闭标签页自动清除）</span>
              </label>

              {ghAuthError && (
                <div className="studio-inline-error" role="alert">
                  <AlertCircle size={14} />
                  <span>{ghAuthError}</span>
                </div>
              )}

              <div className="studio-auth-actions">
                <button
                  type="button"
                  className="studio-primary-sm"
                  disabled={ghVerifying}
                  onClick={handleVerifyGithub}
                >
                  {ghVerifying ? <Loader2 size={14} className="studio-spin" /> : <ShieldCheck size={14} />}
                  <span>{ghVerified ? "重新验证权限" : "验证站长权限"}</span>
                </button>
                <button
                  type="button"
                  className="studio-link-btn"
                  onClick={() => setShowTokenGuide((v) => !v)}
                >
                  {showTokenGuide ? "收起 30 秒创建指南" : "如何 30 秒创建单仓库 Token？"}
                </button>
              </div>

              {showTokenGuide && (
                <ol className="studio-token-guide">
                  <li>
                    打开{" "}
                    <a
                      href="https://github.com/settings/personal-access-tokens/new"
                      target="_blank"
                      rel="noreferrer"
                    >
                      GitHub Fine-Grained Token 页面
                      <ExternalLink size={11} />
                    </a>
                  </li>
                  <li>
                    在 <strong>Repository access</strong> 中选择 <strong>Only select repositories</strong>，仅勾选你的个人主页仓库。
                  </li>
                  <li>
                    在 <strong>Repository permissions</strong> 中将 <strong>Contents</strong> 设为 <code>Read and write</code>（可选将 <strong>Actions</strong> 设为 <code>Read-only</code> 以查看部署进度）。
                  </li>
                  <li>点击底部 Generate token，复制 <code>github_pat_...</code> 粘贴到上方即可。</li>
                </ol>
              )}

              {workflowStatus && (
                <div className="studio-workflow-status">
                  <span>
                    GitHub Pages 部署状态：
                    <strong>
                      {workflowStatus.status === "completed"
                        ? (workflowStatus.conclusion === "success" ? "已上线" : workflowStatus.conclusion)
                        : "正在自动构建中..."}
                    </strong>
                  </span>
                  {workflowStatus.htmlUrl && (
                    <a href={workflowStatus.htmlUrl} target="_blank" rel="noreferrer">
                      查看 Actions 日志 <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ==================== STICKY SAVE BAR ==================== */}
      <div className="studio-footer">
        {saveErrors.length > 0 && (
          <div className="studio-error-box" role="alert">
            <AlertCircle size={15} strokeWidth={1.9} />
            <ul>
              {saveErrors.slice(0, 4).map((err, i) => <li key={i}>{err}</li>)}
            </ul>
          </div>
        )}
        {saveMessage && (
          <div className={`studio-notice-box is-${saveMessage.type}`} role="status">
            <Check size={15} strokeWidth={2} />
            <span>{saveMessage.text}</span>
            {saveMessage.link && (
              <a href={saveMessage.link} target="_blank" rel="noreferrer">
                Commit <ExternalLink size={11} />
              </a>
            )}
          </div>
        )}

        <div className="studio-footer-actions">
          <button
            type="button"
            className="studio-reset-btn"
            disabled={!dirty && uploads.length === 0}
            onClick={handleReset}
          >
            <RotateCcw size={14} strokeWidth={1.8} aria-hidden="true" />
            <span>重置未保存</span>
          </button>

          <button
            type="button"
            className="studio-save-btn"
            disabled={saving}
            onClick={handleSaveOrPublish}
          >
            {saving ? <Loader2 size={15} className="studio-spin" aria-hidden="true" /> : <Save size={15} strokeWidth={1.9} aria-hidden="true" />}
            <span>
              {saving
                ? "正在处理..."
                : (effectiveSaveMode === "local" ? "保存到本地项目" : "保存并发布到 GitHub")}
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
}
