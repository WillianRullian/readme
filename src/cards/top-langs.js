// @ts-check

import { COPY, formatPercent, getLocale } from "../i18n.js";
import {
  FONT_MONO,
  FONT_SANS,
  escapeXml,
  renderCardFrame,
  truncateText,
} from "../svg.js";
import { getTheme, resolveLanguageColor } from "../theme.js";

/**
 * Computes segmented horizontal bar widths summing strictly to totalWidth.
 *
 * @param {{ percent: number }[]} langs Ranked languages.
 * @param {number} totalWidth Bar total pixel width.
 * @returns {number[]} Segment widths.
 */
function computeSegmentWidths(langs, totalWidth) {
  const minW = 4;
  if (langs.length * minW >= totalWidth) {
    const even = totalWidth / langs.length;
    return langs.map(() => even);
  }

  const rawWidths = langs.map((l) => (Math.max(0, l.percent) / 100) * totalWidth);
  let deficit = 0;
  let surplusSum = 0;

  for (const w of rawWidths) {
    if (w < minW) {
      deficit += minW - w;
    } else {
      surplusSum += w - minW;
    }
  }

  return rawWidths.map((w) => {
    if (w < minW) {
      return minW;
    }
    if (deficit > 0 && surplusSum > 0) {
      return w - ((w - minW) / surplusSum) * deficit;
    }
    return w;
  });
}

/**
 * Renders the Top Languages SVG card (/api/top-langs).
 *
 * @param {{ name: string, color?: string | null, percent: number }[]} langs Ranked languages.
 * @param {{
 *   theme?: string,
 *   locale?: string,
 *   width?: number,
 *   customTitle?: string,
 *   hideBorder?: boolean,
 *   ownerAffiliations?: string[]
 * }=} options Rendering options.
 * @returns {string} SVG string.
 */
export function renderTopLangsCard(langs, options = {}) {
  const theme = getTheme(options.theme);
  const themeName = /** @type {"dark" | "light"} */ (theme.name);
  const locale = getLocale(options.locale);
  const copy = COPY[locale].topLangs;

  const width = options.width || 880;
  const padX = 28;
  const innerW = width - padX * 2;
  const affiliations = options.ownerAffiliations || ["OWNER"];
  const isOwnerOnly =
    affiliations.length === 1 && affiliations[0] === "OWNER";
  const metaTag = isOwnerOnly
    ? copy.ownRepos
    : affiliations
        .map((a) => copy.affiliations[a] || a)
        .join(" · ");
  const kicker = options.customTitle || copy.kicker;

  if (!Array.isArray(langs) || langs.length === 0) {
    return renderCardFrame({
      width,
      height: 128,
      theme,
      title: kicker,
      desc: copy.empty,
      kicker,
      metaTag,
      hideBorder: options.hideBorder,
      extraStyles: `
        .empty-msg { font: 500 13.5px ${FONT_SANS}; fill: ${theme.fgMuted}; }
      `,
      body: `
        <rect x="${padX}" y="44" width="${innerW}" height="66" rx="8" fill="${theme.bgElevated}" stroke="${theme.borderNode}" stroke-width="1"/>
        <text x="${width / 2}" y="81" text-anchor="middle" class="empty-msg">${escapeXml(copy.empty)}</text>
      `,
    });
  }

  const visibleLangs = langs.slice(0, 9);
  const resolvedLangs = visibleLangs.map((lang) => ({
    ...lang,
    resolvedColor: resolveLanguageColor(lang.name, lang.color, themeName),
    percentLabel: formatPercent(lang.percent, locale),
  }));

  // Segmented bar
  const barY = 44;
  const barH = 12;
  const segWidths = computeSegmentWidths(resolvedLangs, innerW);
  let segX = padX;
  /** @type {string[]} */
  const barSegments = [];
  /** @type {string[]} */
  const barDividers = [];

  resolvedLangs.forEach((lang, idx) => {
    const w = segWidths[idx];
    barSegments.push(
      `<rect x="${segX.toFixed(2)}" y="${barY}" width="${w.toFixed(2)}" height="${barH}" fill="${lang.resolvedColor}"/>`,
    );
    if (idx > 0) {
      barDividers.push(
        `<rect x="${(segX - 1).toFixed(2)}" y="${barY}" width="2" height="${barH}" fill="${theme.bgSurface}"/>`,
      );
    }
    segX += w;
  });

  // Grid layout
  const cols =
    width < 620
      ? Math.min(2, resolvedLangs.length)
      : resolvedLangs.length <= 2
        ? resolvedLangs.length
        : 3;
  const gapX = cols === 3 ? 13 : cols === 2 ? 12 : 0;
  const cellW = (innerW - gapX * (cols - 1)) / cols;
  const cellH = 44;
  const gapY = 10;
  const gridStartY = 68;
  const rows = Math.ceil(resolvedLangs.length / cols);
  const height = gridStartY + rows * cellH + (rows - 1) * gapY + 18;
  const maxNameChars = Math.max(10, Math.floor((cellW - 96) / 7.4));

  const cellsSvg = resolvedLangs
    .map((lang, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cellX = padX + col * (cellW + gapX);
      const cellY = gridStartY + row * (cellH + gapY);
      const pctClass = idx === 0 ? "lang-pct-top" : "lang-pct";

      return `
        <rect x="${cellX.toFixed(2)}" y="${cellY}" width="${cellW.toFixed(2)}" height="${cellH}" rx="8" fill="${theme.bgElevated}" stroke="${theme.borderNode}" stroke-width="1"/>
        <rect x="${(cellX + 12).toFixed(2)}" y="${cellY + 12}" width="4" height="20" rx="2" fill="${lang.resolvedColor}"/>
        <text x="${(cellX + 26).toFixed(2)}" y="${cellY + 26.5}" class="lang-name">${escapeXml(truncateText(lang.name, maxNameChars))}</text>
        <text x="${(cellX + cellW - 14).toFixed(2)}" y="${cellY + 26.5}" text-anchor="end" class="${pctClass}">${escapeXml(lang.percentLabel)}</text>
      `;
    })
    .join("");

  const descSummary = resolvedLangs
    .map((l) => `${l.name} ${l.percentLabel}`)
    .join(", ");

  return renderCardFrame({
    width,
    height,
    theme,
    title: kicker,
    desc: descSummary,
    kicker,
    metaTag,
    hideBorder: options.hideBorder,
    extraStyles: `
      .lang-name { font: 600 13.5px ${FONT_SANS}; fill: ${theme.fgPrimary}; }
      .lang-pct-top { font: 700 13.5px ${FONT_MONO}; fill: ${theme.fgPrimary}; font-variant-numeric: tabular-nums; }
      .lang-pct { font: 700 13.5px ${FONT_MONO}; fill: ${theme.fgMuted}; font-variant-numeric: tabular-nums; }
    `,
    body: `
      <defs>
        <clipPath id="langBarClip">
          <rect x="${padX}" y="${barY}" width="${innerW}" height="${barH}" rx="6"/>
        </clipPath>
      </defs>
      <rect x="${padX}" y="${barY}" width="${innerW}" height="${barH}" rx="6" fill="${theme.bgTrack}"/>
      <g clip-path="url(#langBarClip)">
        ${barSegments.join("")}
        ${barDividers.join("")}
      </g>
      ${cellsSvg}
    `,
  });
}
