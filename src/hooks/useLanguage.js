import { useSyncExternalStore } from "react";
import { useSiteConfig } from "../siteConfig";

const storageKey = "anleeno-lang";
const listeners = new Set();

function readStoredLang() {
  if (typeof window === "undefined") return "en";
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === "zh" || saved === "en") return saved;
  } catch { /* Storage may be disabled in private mode. */ }
  return "en";
}

let currentLang = readStoredLang();

function syncDocumentLang(lang) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.lang = lang;
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
}

syncDocumentLang(currentLang);

function subscribe(listener) {
  listeners.add(listener);
  if (typeof window === "undefined") return () => listeners.delete(listener);
  const onStorage = (event) => {
    if (event.key === null || event.key === storageKey) {
      currentLang = readStoredLang();
      syncDocumentLang(currentLang);
      listeners.forEach((fn) => fn());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  return currentLang;
}

function getServerSnapshot() {
  return "en";
}

export function setLanguage(next) {
  const normalized = next === "zh" ? "zh" : "en";
  if (normalized === currentLang) return;
  currentLang = normalized;
  syncDocumentLang(currentLang);
  try {
    if (typeof window !== "undefined") window.localStorage.setItem(storageKey, currentLang);
  } catch { /* Keep in-memory state when storage is unavailable. */ }
  listeners.forEach((fn) => fn());
}

export default function useLanguage() {
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const { i18nZh } = useSiteConfig();
  const toggleLanguage = () => setLanguage(lang === "zh" ? "en" : "zh");
  const isZh = lang === "zh";
  return { lang, isZh, toggleLanguage, zh: i18nZh };
}
