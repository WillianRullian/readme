// @ts-check

import { AppError } from "./github.js";
import { COPY, getLocale } from "./i18n.js";
import { renderErrorCard } from "./svg.js";
import { getTheme } from "./theme.js";

const USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const REPO_RE = /^[a-zA-Z0-9._-]{1,100}$/;

/**
 * Validates a GitHub username/organization login.
 *
 * @param {unknown} value Candidate login.
 * @returns {boolean} True when valid.
 */
export function isValidUsername(value) {
  return (
    typeof value === "string" &&
    USERNAME_RE.test(value) &&
    !value.includes("--")
  );
}

/**
 * Validates a GitHub repository name.
 *
 * @param {unknown} value Candidate repo name.
 * @returns {boolean} True when valid.
 */
export function isValidRepoName(value) {
  return (
    typeof value === "string" &&
    REPO_RE.test(value) &&
    value !== "." &&
    value !== ".."
  );
}

/**
 * Parses boolean query parameter safely.
 *
 * @param {unknown} val Query parameter value.
 * @param {boolean} def Default value.
 * @returns {boolean} Parsed boolean.
 */
export function parseBoolean(val, def = false) {
  if (typeof val === "boolean") {
    return val;
  }
  if (typeof val === "string") {
    const low = val.trim().toLowerCase();
    if (low === "true") {
      return true;
    }
    if (low === "false") {
      return false;
    }
  }
  return def;
}

/**
 * Parses and clamps a numeric query parameter safely.
 *
 * @param {unknown} val Raw value.
 * @param {number} def Default value.
 * @param {number} min Minimum allowed.
 * @param {number} max Maximum allowed.
 * @returns {number} Clamped number.
 */
export function parseNumber(val, def, min, max) {
  if (typeof val === "number" && Number.isFinite(val)) {
    return Math.max(min, Math.min(max, val));
  }
  if (typeof val === "string" && /^-?\d+(\.\d+)?$/.test(val.trim())) {
    const parsed = Number(val.trim());
    if (Number.isFinite(parsed)) {
      return Math.max(min, Math.min(max, parsed));
    }
  }
  return def;
}

/**
 * Parses a comma-separated string query parameter safely.
 *
 * @param {unknown} val Raw value.
 * @returns {string[]} Trimmed non-empty items.
 */
export function parseCsv(val) {
  if (typeof val !== "string" || !val.trim()) {
    return [];
  }
  return val
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 100);
}

/**
 * Extracts and normalizes common query parameters across all endpoints.
 *
 * @param {Record<string, unknown>} query Request query object.
 * @returns {{
 *   themeName: "dark" | "light",
 *   theme: import("./theme.js").THEMES.dark,
 *   locale: "pt-br" | "en",
 *   width: number,
 *   customTitle: string | undefined,
 *   hideBorder: boolean
 * }} Normalized common options.
 */
export function parseCommonParams(query = {}) {
  const theme = getTheme(
    typeof query.theme === "string" ? query.theme : undefined,
  );
  const locale = getLocale(
    typeof query.locale === "string" ? query.locale : undefined,
  );
  const width = Math.round(parseNumber(query.width, 880, 440, 1200));
  const rawTitle =
    typeof query.custom_title === "string"
      ? query.custom_title.trim()
      : undefined;
  const customTitle = rawTitle ? rawTitle.slice(0, 48).toUpperCase() : undefined;
  const hideBorder = parseBoolean(query.hide_border, false);

  return {
    themeName: /** @type {"dark" | "light"} */ (theme.name),
    theme,
    locale,
    width,
    customTitle,
    hideBorder,
  };
}

/**
 * Writes an SVG response with GitHub-safe security and cache headers.
 *
 * @param {any} res HTTP/Vercel response object.
 * @param {string} svg Rendered SVG string.
 * @param {{ isError?: boolean, cacheSeconds?: number }=} options Response options.
 * @returns {any} Result of res.send / res.end.
 */
export function sendSvg(res, svg, { isError = false, cacheSeconds = 14400 } = {}) {
  res.statusCode = 200;
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  );

  if (isError) {
    res.setHeader(
      "Cache-Control",
      "no-cache, no-store, must-revalidate, max-age=0, s-maxage=0",
    );
  } else {
    res.setHeader(
      "Cache-Control",
      `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}, stale-while-revalidate=86400`,
    );
  }

  return typeof res.send === "function" ? res.send(svg) : res.end(svg);
}

/**
 * Checks whether username passes optional WHITELIST env restriction.
 *
 * @param {string} username GitHub login.
 * @param {Record<string, string | undefined>=} env Environment variables.
 * @returns {boolean} True when allowed.
 */
export function isUsernameAllowed(username, env = process.env) {
  if (!env.WHITELIST || !env.WHITELIST.trim()) {
    return true;
  }
  const allowed = env.WHITELIST.split(",")
    .map((u) => u.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(username.toLowerCase());
}

/**
 * Renders and sends a safe SVG error response from a thrown error.
 *
 * @param {any} res HTTP/Vercel response object.
 * @param {unknown} err Thrown error.
 * @param {{ theme: import("./theme.js").THEMES.dark, locale: "pt-br" | "en", width: number, hideBorder: boolean }} common Common params.
 * @returns {any} Result of sendSvg.
 */
export function sendErrorSvg(res, err, common) {
  const errCopy = (COPY[common.locale] || COPY["pt-br"]).error;
  const isAppErr = err instanceof AppError;
  const code = isAppErr ? err.code : "UPSTREAM_ERROR";

  let message = errCopy.fallbackMessage;
  let hint;
  if (isAppErr) {
    message =
      common.locale === "en" && err.messageEn ? err.messageEn : err.message;
    hint = common.locale === "en" && err.hintEn ? err.hintEn : err.hint;
  }

  const svg = renderErrorCard({
    code,
    message,
    hint,
    theme: common.theme,
    locale: common.locale,
    width: common.width,
    hideBorder: common.hideBorder,
  });

  return sendSvg(res, svg, { isError: true });
}
