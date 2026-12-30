function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function hexToRgb(hex) {
  const clean = (hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 63, g: 74, b: 138 };
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex({ r, g, b }) {
  const toHex = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function mixRgb(a, b, weightB) {
  const w = clamp(weightB, 0, 1);
  return {
    r: a.r * (1 - w) + b.r * w,
    g: a.g * (1 - w) + b.g * w,
    b: a.b * (1 - w) + b.b * w,
  };
}

const WHITE = { r: 255, g: 255, b: 255 };
const INK = { r: 16, g: 19, b: 30 };

export function deriveThemeFromHex(hex) {
  const base = hexToRgb(hex);
  const primary = rgbToHex(base);
  const textColor = rgbToHex(mixRgb(base, INK, 0.12));
  const hover = rgbToHex(mixRgb(base, INK, 0.28));
  const soft = rgbToHex(mixRgb(base, WHITE, 0.25));
  const pale = rgbToHex(mixRgb(base, WHITE, 0.72));
  const border = rgbToHex(mixRgb(base, WHITE, 0.54));
  const surface = rgbToHex(mixRgb(base, WHITE, 0.91));
  const surfaceSoft = rgbToHex(mixRgb(base, WHITE, 0.95));
  const surfaceStrong = rgbToHex(mixRgb(base, WHITE, 0.85));
  const actionHover = rgbToHex(mixRgb(base, INK, 0.2));

  return {
    "--theme-color": primary,
    "--theme-text-color": textColor,
    "--theme-color-hover": hover,
    "--theme-color-soft": soft,
    "--theme-color-pale": pale,
    "--theme-color-border": border,
    "--theme-color-surface": surface,
    "--theme-color-surface-soft": surfaceSoft,
    "--theme-color-surface-strong": surfaceStrong,
    "--theme-color-translucent": `rgba(${base.r}, ${base.g}, ${base.b}, 0.12)`,
    "--theme-action-color": primary,
    "--theme-action-hover": actionHover,
  };
}

export const THEME_PRESETS = [
  {
    id: "apple-blue",
    name: "Apple Blue",
    nameZh: "Apple 经典蓝",
    hex: "#0071e3",
  },
  {
    id: "oxford-indigo",
    name: "Oxford Indigo",
    nameZh: "牛津靛蓝",
    hex: "#3f4a8a",
  },
  {
    id: "cambridge-pine",
    name: "Cambridge Pine",
    nameZh: "剑桥松绿",
    hex: "#2d5a4c",
  },
  {
    id: "crimson-monograph",
    name: "Crimson Monograph",
    nameZh: "古典绛红",
    hex: "#7c2d36",
  },
  {
    id: "slate-graphite",
    name: "Slate Graphite",
    nameZh: "石墨石青",
    hex: "#3b495e",
  },
  {
    id: "warm-terracotta",
    name: "Warm Terracotta",
    nameZh: "暖陶赤褐",
    hex: "#8a4b38",
  },
];
