// @ts-check

/**
 * Precision Teal & Deep Steel Editorial design tokens.
 */
export const THEMES = {
  dark: {
    name: "dark",
    bgSurface: "#131922",
    bgElevated: "#1B2330",
    bgTrack: "#232D3D",
    bgTopicPill: "#131922",
    borderCard: "#2B3544",
    borderNode: "#384457",
    fgPrimary: "#F0F6FC",
    fgBody: "#C9D1D9",
    fgMuted: "#9BA6B2",
    accentPrimary: "#2DD4BF",
    accentSecondary: "#7DD3FC",
    dangerFg: "#FDA4AF",
    dangerBg: "#221820",
    dangerBorder: "#7F1D1D",
  },
  light: {
    name: "light",
    bgSurface: "#F6F8FA",
    bgElevated: "#FFFFFF",
    bgTrack: "#E2E8F0",
    bgTopicPill: "#F6F8FA",
    borderCard: "#D0D7DE",
    borderNode: "#BCC6D0",
    fgPrimary: "#111827",
    fgBody: "#24292F",
    fgMuted: "#57606A",
    accentPrimary: "#0F766E",
    accentSecondary: "#0369A1",
    dangerFg: "#B91C1C",
    dangerBg: "#FEF2F2",
    dangerBorder: "#FECACA",
  },
};

/**
 * WCAG 2.2 AA calibrated language colors per theme (>= 4.3:1 on bgElevated).
 */
export const LANGUAGE_COLORS = {
  dark: {
    Python: "#4B8BBE",
    Go: "#00ADD8",
    TypeScript: "#4B9CE2",
    JavaScript: "#EAB308",
    Java: "#E08A3C",
    C: "#94A3B8",
    "C++": "#F472B6",
    Rust: "#EA8C55",
    SQL: "#38BDF8",
    PLpgSQL: "#60A5FA",
    Dockerfile: "#2DD4BF",
    Shell: "#4ADE80",
    HTML: "#FB7185",
    CSS: "#A78BFA",
    Kotlin: "#C084FC",
    Other: "#7A8B9E",
  },
  light: {
    Python: "#2B5B84",
    Go: "#007D9C",
    TypeScript: "#235A97",
    JavaScript: "#A16207",
    Java: "#9A5410",
    C: "#475569",
    "C++": "#BE185D",
    Rust: "#B45309",
    SQL: "#0369A1",
    PLpgSQL: "#1D4ED8",
    Dockerfile: "#0F766E",
    Shell: "#15803D",
    HTML: "#C2410C",
    CSS: "#6D28D9",
    Kotlin: "#7E22CE",
    Other: "#475569",
  },
};

/**
 * Computes relative luminance of a #RRGGBB hex color.
 *
 * @param {string} hex Hex color (#RRGGBB or #RGB).
 * @returns {number} Relative luminance in [0, 1].
 */
function relativeLuminance(hex) {
  let clean = String(hex).replace(/^#/, "");
  if (clean.length === 3) {
    clean = clean
      .split("")
      .map((c) => c + c)
      .join("");
  }
  const channels = [0, 2, 4].map((idx) => {
    const srgb = parseInt(clean.slice(idx, idx + 2), 16) / 255;
    return srgb <= 0.03928
      ? srgb / 12.92
      : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * Calculates WCAG 2.2 contrast ratio between two hex colors.
 *
 * @param {string} hexA First hex color.
 * @param {string} hexB Second hex color.
 * @returns {number} Contrast ratio in [1, 21].
 */
export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Resolves theme tokens from a query string value.
 *
 * @param {string=} themeName Theme identifier ("dark" | "light").
 * @returns {typeof THEMES.dark} Theme object.
 */
export function getTheme(themeName) {
  if (typeof themeName === "string" && themeName.toLowerCase() === "light") {
    return THEMES.light;
  }
  return THEMES.dark;
}

/**
 * Resolves a WCAG-safe color for a programming language on bgElevated.
 *
 * @param {string} langName Language name.
 * @param {string | null | undefined} rawHex Raw GitHub Linguist hex color.
 * @param {"dark" | "light"} themeName Target theme name.
 * @returns {string} Calibrated hex color.
 */
export function resolveLanguageColor(langName, rawHex, themeName = "dark") {
  const palette = LANGUAGE_COLORS[themeName] || LANGUAGE_COLORS.dark;
  const direct = palette[langName];
  if (direct) {
    return direct;
  }

  const normalized = Object.keys(palette).find(
    (k) => k.toLowerCase() === String(langName || "").toLowerCase(),
  );
  if (normalized) {
    return palette[normalized];
  }

  const bg = (THEMES[themeName] || THEMES.dark).bgElevated;
  if (
    typeof rawHex === "string" &&
    /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(rawHex) &&
    contrastRatio(rawHex, bg) >= 3.5
  ) {
    return rawHex;
  }

  return palette.Other;
}
