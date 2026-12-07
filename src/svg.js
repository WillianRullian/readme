// @ts-check

import { COPY } from "./i18n.js";

export const FONT_SANS =
  "'Segoe UI', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";
export const FONT_MONO =
  "'JetBrains Mono', 'Cascadia Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

/**
 * Escapes XML special characters to prevent markup injection in SVG.
 *
 * @param {unknown} input Raw value.
 * @returns {string} Escaped XML-safe string.
 */
export function escapeXml(input) {
  return String(input ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Truncates text to maxChars with a single-character ellipsis.
 *
 * @param {string} text Input string.
 * @param {number} maxChars Maximum length.
 * @returns {string} Truncated string.
 */
export function truncateText(text, maxChars) {
  const clean = String(text || "")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= maxChars) {
    return clean;
  }
  return `${clean.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

/**
 * Wraps text across at most maxLines lines respecting word boundaries.
 *
 * @param {string} text Raw text.
 * @param {number} maxCharsPerLine Max characters per line.
 * @param {number=} maxLines Max line count.
 * @returns {string[]} Array of wrapped lines.
 */
export function wrapText(text, maxCharsPerLine, maxLines = 2) {
  const clean = String(text || "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) {
    return [];
  }

  const words = clean.split(" ");
  /** @type {string[]} */
  const lines = [];
  let current = "";
  let idx = 0;

  while (idx < words.length && lines.length < maxLines) {
    const word = words[idx];
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
      idx += 1;
    } else if (!current) {
      lines.push(truncateText(word, maxCharsPerLine));
      idx += 1;
    } else {
      lines.push(current);
      current = "";
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (idx < words.length && lines.length > 0) {
    const lastIdx = lines.length - 1;
    lines[lastIdx] = truncateText(
      `${lines[lastIdx]} ${words.slice(idx).join(" ")}`,
      maxCharsPerLine,
    );
  }

  return lines.slice(0, maxLines);
}

/**
 * Renders the unified Precision Teal & Deep Steel Editorial SVG card frame.
 *
 * @param {object} params Frame parameters.
 * @param {number} params.width SVG width.
 * @param {number} params.height SVG height.
 * @param {import("./theme.js").THEMES.dark} params.theme Active theme tokens.
 * @param {string} params.title Accessible SVG title.
 * @param {string} params.desc Accessible SVG description.
 * @param {string} params.kicker Top-left monospace kicker.
 * @param {string=} params.kickerColor Kicker dot/text color override.
 * @param {string} params.metaTag Top-right monospace tag.
 * @param {boolean=} params.hideBorder Whether to hide outer border.
 * @param {string=} params.extraStyles Additional CSS classes.
 * @param {string} params.body Inner SVG markup.
 * @returns {string} Complete GitHub-safe SVG string.
 */
export function renderCardFrame({
  width,
  height,
  theme,
  title,
  desc,
  kicker,
  kickerColor = theme.accentPrimary,
  metaTag,
  hideBorder = false,
  extraStyles = "",
  body,
}) {
  const strokeOpacity = hideBorder ? "0" : "1";

  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="titleId descId">
  <title id="titleId">${escapeXml(title)}</title>
  <desc id="descId">${escapeXml(desc)}</desc>
  <style>
    .kicker {
      font: 700 11.5px ${FONT_MONO};
      fill: ${kickerColor};
      letter-spacing: 0.4px;
    }
    .meta-tag {
      font: 600 11px ${FONT_MONO};
      fill: ${theme.fgMuted};
      letter-spacing: 0.3px;
    }
    ${extraStyles}
    @media (prefers-reduced-motion: reduce) {
      * {
        animation: none !important;
        transition: none !important;
      }
    }
  </style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${theme.bgSurface}" stroke="${theme.borderCard}" stroke-opacity="${strokeOpacity}"/>
  <circle cx="32" cy="26" r="3" fill="${kickerColor}"/>
  <text x="43" y="30" class="kicker">${escapeXml(kicker)}</text>
  <text x="${width - 28}" y="30" text-anchor="end" class="meta-tag">${escapeXml(metaTag)}</text>
  ${body}
</svg>`;
}

/**
 * Renders a safe, design-system-aligned SVG error card.
 *
 * @param {object} params Error card parameters.
 * @param {string} params.code Error category code.
 * @param {string} params.message Safe user-facing error summary.
 * @param {string=} params.hint Optional guidance line.
 * @param {import("./theme.js").THEMES.dark} params.theme Active theme tokens.
 * @param {"pt-br" | "en"} params.locale Active locale.
 * @param {number=} params.width Card width.
 * @param {boolean=} params.hideBorder Whether to hide outer border.
 * @returns {string} Error SVG string.
 */
export function renderErrorCard({
  code,
  message,
  hint,
  theme,
  locale,
  width = 880,
  hideBorder = false,
}) {
  const copy = (COPY[locale] || COPY["pt-br"]).error;
  const tag = copy.codes[code] || copy.codes.UPSTREAM_ERROR;
  const maxMsgChars = Math.max(36, Math.floor((width - 104) / 7.2));
  const maxHintChars = Math.max(40, Math.floor((width - 104) / 6.6));
  const safeMsg = truncateText(message || copy.fallbackMessage, maxMsgChars);
  const safeHint = truncateText(hint || copy.defaultHint, maxHintChars);

  return renderCardFrame({
    width,
    height: 124,
    theme,
    title: `${copy.kicker} — ${tag}`,
    desc: `${safeMsg} ${safeHint}`,
    kicker: copy.kicker,
    kickerColor: theme.dangerFg,
    metaTag: tag,
    hideBorder,
    extraStyles: `
      .err-title { font: 600 13.5px ${FONT_SANS}; fill: ${theme.fgPrimary}; }
      .err-hint { font: 400 12px ${FONT_SANS}; fill: ${theme.fgMuted}; }
    `,
    body: `
      <rect x="28" y="44" width="${width - 56}" height="62" rx="8" fill="${theme.dangerBg}" stroke="${theme.dangerBorder}" stroke-width="1.2"/>
      <g transform="translate(44, 59)" stroke="${theme.dangerFg}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <circle cx="8" cy="8" r="7"/>
        <line x1="8" y1="4.8" x2="8" y2="8.6"/>
        <circle cx="8" cy="11.3" r="0.6" fill="${theme.dangerFg}"/>
      </g>
      <text x="70" y="71" class="err-title">${escapeXml(safeMsg)}</text>
      <text x="70" y="91" class="err-hint">${escapeXml(safeHint)}</text>
    `,
  });
}
