// @ts-check

import {
  COPY,
  formatDateRange,
  formatNumber,
  getLocale,
} from "../i18n.js";
import { FONT_MONO, FONT_SANS, escapeXml, renderCardFrame } from "../svg.js";
import { getTheme } from "../theme.js";

/**
 * Renders the GitHub Consistency / Streak SVG card (/api/streak).
 *
 * @param {{
 *   totalContributions: number,
 *   activeDays: number,
 *   currentStreak: { length: number, start: string | null, end: string | null },
 *   longestStreak: { length: number, start: string | null, end: string | null },
 *   rangeStart: string | null,
 *   rangeEnd: string | null
 * }} streak Computed streak metrics.
 * @param {{
 *   theme?: string,
 *   locale?: string,
 *   width?: number,
 *   customTitle?: string,
 *   hideBorder?: boolean,
 *   todayISO?: string
 * }=} options Rendering options.
 * @returns {string} SVG string.
 */
export function renderStreakCard(streak, options = {}) {
  const theme = getTheme(options.theme);
  const locale = getLocale(options.locale);
  const copy = COPY[locale].streak;

  const width = options.width || 880;
  const height = 200;
  const padX = 28;
  const innerW = width - padX * 2;
  const gap = 14;
  const sideW = Math.round((innerW - gap * 2) * 0.329);
  const centerW = innerW - gap * 2 - sideW * 2;

  const col1X = padX;
  const col2X = col1X + sideW + gap;
  const col3X = col2X + centerW + gap;

  const cx1 = col1X + sideW / 2;
  const cx2 = col2X + centerW / 2;
  const cx3 = col3X + sideW / 2;

  const totalFormatted = formatNumber(streak.totalContributions, locale);
  const currentLen = Number(streak.currentStreak?.length) || 0;
  const longestLen = Number(streak.longestStreak?.length) || 0;
  const longestUnit = longestLen === 1 ? copy.daySingular : copy.dayPlural;
  const currentUnit = currentLen === 1 ? copy.daySingular : copy.dayPlural;

  const totalRange =
    streak.rangeStart && streak.rangeEnd
      ? formatDateRange(
          streak.rangeStart,
          streak.rangeEnd,
          locale,
          options.todayISO,
        )
      : copy.noContributions;

  const currentRange =
    currentLen > 0 && streak.currentStreak.start && streak.currentStreak.end
      ? formatDateRange(
          streak.currentStreak.start,
          streak.currentStreak.end,
          locale,
          options.todayISO,
        )
      : copy.noActiveStreak;

  const longestRange =
    longestLen > 0 && streak.longestStreak.start && streak.longestStreak.end
      ? formatDateRange(
          streak.longestStreak.start,
          streak.longestStreak.end,
          locale,
          options.todayISO,
        )
      : copy.noContributions;

  // Ring geometry
  const ringR = 30;
  const ringCy = 112;
  const circumference = 2 * Math.PI * ringR;
  let ratio = 0;
  if (currentLen > 0) {
    ratio =
      longestLen > 0
        ? Math.max(0.15, Math.min(1, currentLen / longestLen))
        : 1;
  }
  const dashOffset = (circumference * (1 - ratio)).toFixed(2);

  let ringNumSize = 26;
  if (currentLen >= 1000) {
    ringNumSize = 19;
  } else if (currentLen >= 100) {
    ringNumSize = 22;
  }

  const isCompact = width < 600;
  const kpiSideSize = isCompact ? 26 : 34;
  const dateRangeSize = isCompact ? 10.5 : 12;

  const kicker = options.customTitle || copy.kicker;
  const desc = `${copy.totalLabel}: ${totalFormatted}, ${copy.currentLabel}: ${currentLen} ${currentUnit}, ${copy.longestLabel}: ${longestLen} ${longestUnit}`;

  return renderCardFrame({
    width,
    height,
    theme,
    title: kicker,
    desc,
    kicker,
    metaTag: copy.last12Months,
    hideBorder: options.hideBorder,
    extraStyles: `
      .kpi-label { font: 600 11px ${FONT_MONO}; fill: ${theme.fgMuted}; letter-spacing: 0.3px; }
      .kpi-label-accent { font: 700 11px ${FONT_MONO}; fill: ${theme.accentPrimary}; letter-spacing: 0.3px; }
      .kpi-side { font: 700 ${kpiSideSize}px ${FONT_MONO}; fill: ${theme.fgPrimary}; font-variant-numeric: tabular-nums; }
      .kpi-unit { font: 500 13px ${FONT_SANS}; fill: ${theme.fgMuted}; }
      .kpi-ring { font: 700 ${ringNumSize}px ${FONT_MONO}; fill: ${currentLen > 0 ? theme.accentPrimary : theme.fgMuted}; font-variant-numeric: tabular-nums; }
      .date-range { font: 500 ${dateRangeSize}px ${FONT_SANS}; fill: ${theme.fgMuted}; }
    `,
    body: `
      <!-- Left module: Contributions -->
      <rect x="${col1X}" y="44" width="${sideW}" height="140" rx="8" fill="${theme.bgElevated}" stroke="${theme.borderNode}" stroke-width="1.2"/>
      <text x="${cx1}" y="66" text-anchor="middle" class="kpi-label">${escapeXml(copy.totalLabel)}</text>
      <text x="${cx1}" y="120" text-anchor="middle" class="kpi-side" data-testid="total-contributions">${escapeXml(totalFormatted)}</text>
      <rect x="${cx1 - 16}" y="134" width="32" height="2" rx="1" fill="${theme.accentSecondary}"/>
      <text x="${cx1}" y="166" text-anchor="middle" class="date-range">${escapeXml(totalRange)}</text>

      <!-- Center module: Current Streak (focal) -->
      <rect x="${col2X}" y="44" width="${centerW}" height="140" rx="8" fill="${theme.bgElevated}" stroke="${theme.accentPrimary}" stroke-width="1.5"/>
      <text x="${cx2}" y="66" text-anchor="middle" class="kpi-label-accent">${escapeXml(copy.currentLabel)}</text>
      <circle cx="${cx2}" cy="${ringCy}" r="${ringR}" fill="none" stroke="${theme.bgTrack}" stroke-width="4"/>
      ${
        currentLen > 0
          ? `<circle cx="${cx2}" cy="${ringCy}" r="${ringR}" fill="none" stroke="${theme.accentPrimary}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${dashOffset}" transform="rotate(-90 ${cx2} ${ringCy})"/>
      <circle cx="${cx2}" cy="${ringCy - ringR}" r="3.5" fill="${theme.accentPrimary}"/>`
          : ""
      }
      <text x="${cx2}" y="${ringCy + 1}" text-anchor="middle" dominant-baseline="central" class="kpi-ring" data-testid="current-streak">${currentLen}</text>
      <text x="${cx2}" y="166" text-anchor="middle" class="date-range">${escapeXml(currentRange)}</text>

      <!-- Right module: Longest Streak -->
      <rect x="${col3X}" y="44" width="${sideW}" height="140" rx="8" fill="${theme.bgElevated}" stroke="${theme.borderNode}" stroke-width="1.2"/>
      <text x="${cx3}" y="66" text-anchor="middle" class="kpi-label">${escapeXml(copy.longestLabel)}</text>
      <text x="${cx3}" y="120" text-anchor="middle" class="kpi-side" data-testid="longest-streak">${longestLen}<tspan class="kpi-unit"> ${escapeXml(longestUnit)}</tspan></text>
      <rect x="${cx3 - 16}" y="134" width="32" height="2" rx="1" fill="${theme.accentPrimary}" opacity="0.7"/>
      <text x="${cx3}" y="166" text-anchor="middle" class="date-range">${escapeXml(longestRange)}</text>
    `,
  });
}
