import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

const storageKey = "anleeno-color-mode-minimal";
const THEME_SWITCH_FALLBACK_MS = 240;

function readPreference() {
  if (typeof window === "undefined") return "light";
  try {
    const value = window.localStorage.getItem(storageKey);
    if (value === "dark" || value === "light") return value;
  } catch { /* The toggle also works when storage is unavailable. */ }
  return "light";
}

function applyDocumentTheme(nextMode) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = nextMode;
  document.documentElement.style.colorScheme = nextMode;
}

function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
}

export default function useColorMode() {
  const [mode, setMode] = useState(readPreference);
  const modeRef = useRef(mode);
  const switchTimerRef = useRef(null);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onStorage = (event) => {
      if (event.key === null || event.key === storageKey) {
        const next = readPreference();
        modeRef.current = next;
        setMode(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    applyDocumentTheme(mode);
  }, [mode]);

  useEffect(() => () => {
    if (switchTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(switchTimerRef.current);
      switchTimerRef.current = null;
      if (typeof document !== "undefined") {
        document.documentElement.classList.remove("is-theme-switching");
      }
    }
  }, []);

  const toggleMode = useCallback(() => {
    const next = modeRef.current === "dark" ? "light" : "dark";
    modeRef.current = next;

    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(storageKey, next);
      }
    } catch { /* Keep in-memory preference for this visit. */ }

    if (typeof document === "undefined") {
      setMode(next);
      return;
    }

    const reducedMotion = prefersReducedMotion();

    if (
      typeof document.startViewTransition === "function" &&
      !reducedMotion &&
      !document.hidden
    ) {
      if (switchTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(switchTimerRef.current);
        switchTimerRef.current = null;
      }
      document.documentElement.classList.remove("is-theme-switching");

      let applied = false;
      const commitTheme = () => {
        const target = modeRef.current;
        applied = true;
        applyDocumentTheme(target);
        flushSync(() => {
          setMode(target);
        });
        // Allow passive Header surface-probe effects to commit before the new snapshot is captured.
        if (typeof window !== "undefined") {
          return new Promise((resolve) => {
            window.setTimeout(resolve, 0);
          });
        }
        return undefined;
      };

      try {
        const transition = document.startViewTransition(commitTheme);
        transition?.ready?.catch(() => {});
        transition?.finished?.catch(() => {});
      } catch {
        if (!applied) {
          const target = modeRef.current;
          applyDocumentTheme(target);
          setMode(target);
        }
      }
      return;
    }

    if (!reducedMotion && typeof window !== "undefined") {
      if (switchTimerRef.current !== null) {
        window.clearTimeout(switchTimerRef.current);
      }
      document.documentElement.classList.add("is-theme-switching");
      switchTimerRef.current = window.setTimeout(() => {
        document.documentElement.classList.remove("is-theme-switching");
        switchTimerRef.current = null;
      }, THEME_SWITCH_FALLBACK_MS);
    }

    applyDocumentTheme(next);
    setMode(next);
  }, []);

  return [mode, toggleMode];
}
