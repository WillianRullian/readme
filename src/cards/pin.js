// @ts-check

import { COPY, formatNumber, getLocale } from "../i18n.js";
import {
  FONT_MONO,
  FONT_SANS,
  escapeXml,
  renderCardFrame,
  truncateText,
  wrapText,
} from "../svg.js";
import { getTheme, resolveLanguageColor } from "../theme.js";

/**
 * Renders the GitHub repository showcase SVG card (/api/pin).
 *
 * @param {{
 *   name: string,
 *   owner: string,
 *   nameWithOwner: string,
 *   description: string | null,
 *   isArchived?: boolean,
 *   stargazerCount?: number,
 *   forkCount?: number,
 *   primaryLanguage?: { name: string, color?: string | null } | null,
 *   licenseSpdxId?: string | null,
 *   topics?: string[]
 * }} repo Repository metadata.
 * @param {{
 *   theme?: string,
 *   locale?: string,
 *   width?: number,
 *   customTitle?: string,
 *   hideBorder?: boolean,
 *   showOwner?: boolean,
 *   showTopics?: boolean,
 *   maxTopics?: number,
 *   showZeroStats?: boolean
 * }=} options Rendering options.
 * @returns {string} SVG string.
 */
export function renderPinCard(repo, options = {}) {
  const theme = getTheme(options.theme);
  const themeName = /** @type {"dark" | "light"} */ (theme.name);
  const locale = getLocale(options.locale);
  const copy = COPY[locale].pin;

  const width = options.width || 880;
  const padX = 28;
  const innerW = width - padX * 2;
  const moduleY = 42;
  const showOwner = options.showOwner !== false;
  const showTopics = options.showTopics !== false;
  const maxTopics = Math.max(0, Math.min(6, options.maxTopics ?? 5));
  const showZeroStats = Boolean(options.showZeroStats);

  let metaTag = copy.publicRepo;
  if (repo.isArchived) {
    metaTag = copy.archived;
  } else if (repo.licenseSpdxId && repo.licenseSpdxId !== "NOASSERTION") {
    metaTag = `${copy.openSourcePrefix}${repo.licenseSpdxId}`;
  }

  const starCount = Number(repo.stargazerCount) || 0;
  const forkCount = Number(repo.forkCount) || 0;
  const showStars = starCount > 0 || showZeroStats;
  const showForks = forkCount > 0 || showZeroStats;

  // Build right-aligned metadata items (from right edge leftward)
  let cursorRight = width - 44;
  /** @type {string[]} */
  const rightMetaNodes = [];
  let rightMetaWidth = 0;

  if (showForks) {
    const label = formatNumber(forkCount, locale);
    const labelW = label.length * 7.6;
    const itemW = 18 + labelW;
    const startX = cursorRight - itemW;
    rightMetaNodes.push(`
      <g data-testid="forks" transform="translate(${startX}, 56)">
        <g stroke="${theme.fgMuted}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <circle cx="4" cy="3.5" r="1.7"/>
          <circle cx="10" cy="3.5" r="1.7"/>
          <circle cx="7" cy="11.5" r="1.7"/>
          <path d="M4 5.2v1.3a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2V5.2M7 8.5v1.3"/>
        </g>
        <text x="18" y="13" class="meta-num">${escapeXml(label)}</text>
      </g>
    `);
    cursorRight = startX - 16;
    rightMetaWidth += itemW + 16;
  }

  if (showStars) {
    const label = formatNumber(starCount, locale);
    const labelW = label.length * 7.6;
    const itemW = 18 + labelW;
    const startX = cursorRight - itemW;
    rightMetaNodes.push(`
      <g data-testid="stars" transform="translate(${startX}, 56)">
        <path d="M7 1.5l1.65 3.35 3.7.54-2.67 2.6.63 3.68L7 9.93l-3.31 1.74.63-3.68-2.67-2.6 3.7-.54L7 1.5z" stroke="${theme.accentSecondary}" stroke-width="1.3" stroke-linejoin="round" fill="none"/>
        <text x="18" y="13" class="meta-num">${escapeXml(label)}</text>
      </g>
    `);
    cursorRight = startX - 16;
    rightMetaWidth += itemW + 16;
  }

  if (repo.primaryLanguage?.name) {
    const langName = repo.primaryLanguage.name;
    const langColor = resolveLanguageColor(
      langName,
      repo.primaryLanguage.color,
      themeName,
    );
    const labelW = langName.length * 7.6;
    const itemW = 15 + labelW;
    const startX = cursorRight - itemW;
    rightMetaNodes.push(`
      <g data-testid="primary-lang" transform="translate(${startX}, 56)">
        <circle cx="5" cy="9" r="4.5" fill="${langColor}"/>
        <text x="15" y="13" class="lang-tag">${escapeXml(langName)}</text>
      </g>
    `);
    rightMetaWidth += itemW + 16;
  }

  const maxTitleChars = Math.max(
    8,
    Math.floor((innerW - rightMetaWidth - 52) / 9.6),
  );
  const fullTitleText = showOwner ? `${repo.owner} / ${repo.name}` : repo.name;
  let titleSvg;
  if (showOwner && fullTitleText.length <= maxTitleChars) {
    titleSvg = `<tspan class="repo-owner">${escapeXml(repo.owner)} / </tspan><tspan class="repo-name">${escapeXml(repo.name)}</tspan>`;
  } else {
    titleSvg = `<tspan class="repo-name">${escapeXml(truncateText(fullTitleText, maxTitleChars))}</tspan>`;
  }

  const hasDesc = Boolean(repo.description && repo.description.trim());
  const maxCharsPerLine = Math.max(36, Math.floor((innerW - 44) / 7.4));
  const descLines = hasDesc
    ? wrapText(/** @type {string} */ (repo.description), maxCharsPerLine, 2)
    : [copy.noDescription];

  const topics = showTopics ? (repo.topics || []).slice(0, maxTopics) : [];
  const hasTopics = topics.length > 0;
  const topicsY = descLines.length === 2 ? 124 : 106;

  const moduleBottom = hasTopics
    ? topicsY + 22 + 14
    : (descLines.length === 2 ? 112 : 93) + 16;
  const moduleH = moduleBottom - moduleY;
  const height = moduleY + moduleH + 16;

  // Topic pills
  /** @type {string[]} */
  const topicPills = [];
  let pillX = 46;
  const maxPillRight = width - 44;
  for (const topic of topics) {
    const cleanTopic = truncateText(topic, 22);
    const pillW = Math.round(cleanTopic.length * 6.8 + 18);
    if (pillX + pillW > maxPillRight) {
      break;
    }
    topicPills.push(`
      <rect x="${pillX}" y="${topicsY}" width="${pillW}" height="22" rx="6" fill="${theme.bgTopicPill}" stroke="${theme.borderNode}" stroke-width="1"/>
      <text x="${pillX + pillW / 2}" y="${topicsY + 14.5}" text-anchor="middle" class="topic-pill">${escapeXml(cleanTopic)}</text>
    `);
    pillX += pillW + 8;
  }

  const descSvg = descLines
    .map((line, i) => {
      const y = i === 0 ? 93 : 112;
      const cls = hasDesc ? "repo-desc" : "repo-desc-muted";
      return `<text x="46" y="${y}" class="${cls}">${escapeXml(line)}</text>`;
    })
    .join("\n    ");

  return renderCardFrame({
    width,
    height,
    theme,
    title: `${repo.nameWithOwner || fullTitleText} — ${copy.kicker}`,
    desc: `${descLines.join(" ")} ${repo.primaryLanguage?.name || ""}`.trim(),
    kicker: options.customTitle || copy.kicker,
    metaTag,
    hideBorder: options.hideBorder,
    extraStyles: `
      .repo-owner { font: 600 16.5px ${FONT_SANS}; fill: ${theme.fgMuted}; }
      .repo-name { font: 700 17.5px ${FONT_SANS}; fill: ${theme.fgPrimary}; letter-spacing: -0.2px; }
      .repo-desc { font: 400 13.5px ${FONT_SANS}; fill: ${theme.fgBody}; }
      .repo-desc-muted { font: 400 13.5px ${FONT_SANS}; fill: ${theme.fgMuted}; }
      .lang-tag { font: 600 12.5px ${FONT_MONO}; fill: ${theme.fgPrimary}; }
      .meta-num { font: 600 12.5px ${FONT_MONO}; fill: ${theme.fgMuted}; font-variant-numeric: tabular-nums; }
      .topic-pill { font: 500 11px ${FONT_MONO}; fill: ${theme.accentSecondary}; }
    `,
    body: `
      <rect x="${padX}" y="${moduleY}" width="${innerW}" height="${moduleH}" rx="8" fill="${theme.bgElevated}" stroke="${theme.borderNode}" stroke-width="1.2"/>
      <rect x="${padX + 1}" y="${moduleY + 12}" width="3" height="${moduleH - 24}" rx="1.5" fill="${theme.accentPrimary}"/>
      <g transform="translate(46, 56)" stroke="${theme.accentSecondary}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M3 2.5A1.5 1.5 0 0 1 4.5 1h8a.5.5 0 0 1 .5.5v11a.5.5 0 0 1-.5.5h-8A1.5 1.5 0 0 1 3 11.5v-9z"/>
        <path d="M3 10.5h9.5"/>
        <line x1="6" y1="4.5" x2="10" y2="4.5"/>
      </g>
      <text x="70" y="69">${titleSvg}</text>
      ${rightMetaNodes.join("")}
      ${descSvg}
      ${topicPills.join("")}
    `,
  });
}
