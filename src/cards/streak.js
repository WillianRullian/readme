// @ts-check

import { Card } from "../common/Card.js";
import { getCardColors } from "../common/color.js";
import { kFormatter } from "../common/fmt.js";
import { clampValue, parseBorderRadius } from "../common/ops.js";

const DEFAULT_CARD_WIDTH = 495;
const MIN_CARD_WIDTH = 420;
const CARD_HEIGHT = 180;
const EN_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const STREAK_LOCALES = {
  en: {
    title: "Contribution Streak",
    totalLabel: "Total Contributions",
    currentLabel: "Current Streak",
    longestLabel: "Longest Streak",
    daySingular: "day",
    dayPlural: "days",
    noActivity: "No activity",
  },
  "pt-br": {
    title: "Consistência de Contribuições",
    totalLabel: "Contribuições",
    currentLabel: "Sequência Atual",
    longestLabel: "Maior Sequência",
    daySingular: "dia",
    dayPlural: "dias",
    noActivity: "Sem atividade",
  },
};

/**
 * Formats an ISO date string (YYYY-MM-DD) concisely for the card footer.
 *
 * @param {string | null} isoDate Date string in YYYY-MM-DD format.
 * @param {string} resolvedLocale Target locale ("pt-br" or "en").
 * @returns {string} Formatted date string.
 */
const formatShortDate = (isoDate, resolvedLocale) => {
  if (!isoDate) {
    return "";
  }
  const [year, month, day] = isoDate.split("-");
  if (resolvedLocale === "pt-br") {
    return `${day}/${month}/${year.slice(2)}`;
  }
  const monthLabel = EN_MONTHS[parseInt(month, 10) - 1] || month;
  return `${monthLabel} ${parseInt(day, 10)}, ${year.slice(2)}`;
};

/**
 * Formats a start/end date interval for a streak or contribution window.
 *
 * @param {string | null} start Start ISO date.
 * @param {string | null} end End ISO date.
 * @param {string} resolvedLocale Target locale.
 * @param {string} emptyLabel Fallback label when range is empty.
 * @returns {string} Formatted date range string.
 */
const formatDateRange = (start, end, resolvedLocale, emptyLabel) => {
  if (!start || !end) {
    return emptyLabel;
  }
  const formattedStart = formatShortDate(start, resolvedLocale);
  const formattedEnd = formatShortDate(end, resolvedLocale);
  return start === end ? formattedStart : `${formattedStart} – ${formattedEnd}`;
};

/**
 * Formats a streak length with localized singular/plural day unit.
 *
 * @param {number} days Number of days.
 * @param {typeof STREAK_LOCALES.en} copy Localized labels.
 * @returns {string} Formatted duration label.
 */
const formatDaysUnit = (days, copy) => {
  const unit = days === 1 ? copy.daySingular : copy.dayPlural;
  return `${days} ${unit}`;
};

/**
 * Generates CSS styles for the streak card.
 *
 * @param {object} colors Card color palette.
 * @param {string} colors.titleColor Title/primary value color.
 * @param {string} colors.textColor Body/label text color.
 * @param {string} colors.iconColor Accent value color.
 * @param {string} colors.ringColor Streak ring stroke color.
 * @returns {string} CSS rules for the SVG card.
 */
const getStyles = ({ titleColor, textColor, iconColor, ringColor }) => {
  return `
    .streak-value {
      font: 700 26px 'Segoe UI', Ubuntu, Sans-Serif;
      fill: ${titleColor};
    }
    .streak-longest {
      font: 700 22px 'Segoe UI', Ubuntu, Sans-Serif;
      fill: ${titleColor};
    }
    .streak-ring-num {
      font: 800 20px 'Segoe UI', Ubuntu, Sans-Serif;
      fill: ${titleColor};
    }
    .streak-unit {
      font: 700 13px 'Segoe UI', Ubuntu, Sans-Serif;
      fill: ${iconColor};
    }
    .streak-label {
      font: 600 12px 'Segoe UI', Ubuntu, Sans-Serif;
      fill: ${textColor};
    }
    .streak-range {
      font: 400 11px 'Segoe UI', Ubuntu, Sans-Serif;
      fill: ${textColor};
      opacity: 0.75;
    }
    .streak-ring-rim {
      stroke: ${ringColor};
      stroke-opacity: 0.2;
      stroke-width: 4.5;
      fill: none;
    }
    .streak-ring {
      stroke: ${ringColor};
      stroke-width: 4.5;
      stroke-linecap: round;
      fill: none;
      opacity: 0.9;
    }
    .stagger {
      opacity: 0;
      animation: fadeInAnimation 0.4s ease-in-out forwards;
    }
    @media (prefers-reduced-motion: reduce) {
      * {
        animation: none !important;
      }
      .stagger {
        opacity: 1 !important;
      }
    }
  `;
};

/**
 * Renders the GitHub contribution streak SVG card.
 *
 * @param {import("../fetchers/types").StreakData} streakStats Computed streak metrics.
 * @param {Partial<import("./types").StreakCardOptions>=} options Rendering options.
 * @returns {string} Rendered SVG string.
 */
const renderStreakCard = (streakStats, options = {}) => {
  const {
    totalContributions = 0,
    currentStreak = { length: 0, start: null, end: null },
    longestStreak = { length: 0, start: null, end: null },
    rangeStart = null,
    rangeEnd = null,
  } = streakStats;

  const {
    hide_title = false,
    hide_border = false,
    card_width,
    title_color,
    ring_color,
    icon_color,
    text_color,
    bg_color,
    theme = "default",
    custom_title,
    border_radius,
    border_color,
    locale,
    disable_animations = false,
  } = options;

  const resolvedLocale =
    locale && locale.toLowerCase() === "pt-br" ? "pt-br" : "en";
  const copy = STREAK_LOCALES[resolvedLocale];

  const { titleColor, iconColor, textColor, bgColor, borderColor, ringColor } =
    getCardColors({
      title_color,
      text_color,
      icon_color,
      bg_color,
      border_color,
      ring_color,
      theme,
    });

  const parsedWidth = parseInt(String(card_width), 10);
  const width = isNaN(parsedWidth)
    ? DEFAULT_CARD_WIDTH
    : clampValue(parsedWidth, MIN_CARD_WIDTH, 1200);

  const card = new Card({
    customTitle: custom_title,
    defaultTitle: copy.title,
    width,
    height: CARD_HEIGHT,
    border_radius: parseBorderRadius(border_radius),
    colors: {
      titleColor,
      textColor,
      iconColor,
      bgColor,
      borderColor,
    },
  });

  card.setHideBorder(hide_border);
  card.setHideTitle(hide_title);
  card.setCSS(getStyles({ titleColor, textColor, iconColor, ringColor }));

  if (disable_animations) {
    card.disableAnimations();
  }

  const totalFormatted = String(kFormatter(totalContributions));
  const currentFormatted = formatDaysUnit(currentStreak.length, copy);
  const longestFormatted = formatDaysUnit(longestStreak.length, copy);

  const totalRange = formatDateRange(
    rangeStart,
    rangeEnd,
    resolvedLocale,
    copy.noActivity,
  );
  const currentRange = formatDateRange(
    currentStreak.start,
    currentStreak.end,
    resolvedLocale,
    copy.noActivity,
  );
  const longestRange = formatDateRange(
    longestStreak.start,
    longestStreak.end,
    resolvedLocale,
    copy.noActivity,
  );

  card.setAccessibilityLabel({
    title: card.title,
    desc: `${copy.totalLabel}: ${totalContributions}, ${copy.currentLabel}: ${currentFormatted}, ${copy.longestLabel}: ${longestFormatted}`,
  });

  const colWidth = width / 3;
  const col1X = colWidth * 0.5;
  const col2X = colWidth * 1.5;
  const col3X = colWidth * 2.5;
  const ringCircumference = 2 * Math.PI * 24;
  let activeRatio = 0;
  if (longestStreak.length > 0) {
    activeRatio = Math.min(1, currentStreak.length / longestStreak.length);
  } else if (currentStreak.length > 0) {
    activeRatio = 1;
  }
  const ringDashOffset = ringCircumference * (1 - activeRatio);

  return card.render(`
    <line
      x1="${colWidth}"
      y1="12"
      x2="${colWidth}"
      y2="104"
      stroke="${borderColor}"
      stroke-opacity="0.65"
      stroke-width="1"
    />
    <line
      x1="${colWidth * 2}"
      y1="12"
      x2="${colWidth * 2}"
      y2="104"
      stroke="${borderColor}"
      stroke-opacity="0.65"
      stroke-width="1"
    />

    <g class="stagger" style="animation-delay: 150ms" transform="translate(${col1X}, 0)">
      <text x="0" y="34" text-anchor="middle" class="streak-value" data-testid="total-contributions">${totalFormatted}</text>
      <text x="0" y="68" text-anchor="middle" class="streak-label">${copy.totalLabel}</text>
      <text x="0" y="88" text-anchor="middle" class="streak-range" data-testid="total-range">${totalRange}</text>
    </g>

    <g class="stagger" style="animation-delay: 300ms" transform="translate(${col2X}, 0)">
      <circle class="streak-ring-rim" cx="0" cy="28" r="24" />
      ${
        currentStreak.length > 0
          ? `<circle class="streak-ring" cx="0" cy="28" r="24" stroke-dasharray="${ringCircumference.toFixed(2)}" stroke-dashoffset="${ringDashOffset.toFixed(2)}" transform="rotate(-90 0 28)" />`
          : ""
      }
      <text x="0" y="29" text-anchor="middle" dominant-baseline="central" class="streak-ring-num">${currentStreak.length}</text>
      <text x="0" y="68" text-anchor="middle" class="streak-unit" data-testid="current-streak">${currentFormatted}</text>
      <text x="0" y="86" text-anchor="middle" class="streak-label">${copy.currentLabel}</text>
      <text x="0" y="103" text-anchor="middle" class="streak-range" data-testid="current-streak-range">${currentRange}</text>
    </g>

    <g class="stagger" style="animation-delay: 450ms" transform="translate(${col3X}, 0)">
      <text x="0" y="34" text-anchor="middle" class="streak-longest" data-testid="longest-streak">${longestFormatted}</text>
      <text x="0" y="68" text-anchor="middle" class="streak-label">${copy.longestLabel}</text>
      <text x="0" y="88" text-anchor="middle" class="streak-range" data-testid="longest-streak-range">${longestRange}</text>
    </g>
  `);
};

export { renderStreakCard };
export default renderStreakCard;
