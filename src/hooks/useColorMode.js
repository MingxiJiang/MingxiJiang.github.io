import { useEffect, useState } from "react";

const storageKey = "anleeno-color-mode-minimal";

function readPreference() {
  if (typeof window === "undefined") return "light";
  try {
    const value = window.localStorage.getItem(storageKey);
    if (value === "dark" || value === "light") return value;
  } catch { /* The toggle also works when storage is unavailable. */ }
  return "light";
}

export default function useColorMode() {
  const [mode, setMode] = useState(readPreference);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onStorage = (event) => {
      if (event.key === null || event.key === storageKey) {
        setMode(readPreference());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.theme = mode;
    document.documentElement.style.colorScheme = mode;
  }, [mode]);

  function toggleMode() {
    const next = mode === "dark" ? "light" : "dark";
    setMode(next);
    try {
      if (typeof window !== "undefined") window.localStorage.setItem(storageKey, next);
    } catch { /* Keep in-memory preference for this visit. */ }
  }

  return [mode, toggleMode];
}
