// @ts-check

const PT_MONTHS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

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

export const COPY = {
  "pt-br": {
    pin: {
      kicker: "REPOSITÓRIO · GITHUB",
      archived: "ARQUIVADO",
      openSourcePrefix: "OPEN SOURCE · ",
      publicRepo: "REPOSITÓRIO PÚBLICO",
      noDescription: "Sem descrição fornecida no repositório.",
      starsLabel: "estrelas",
      forksLabel: "forks",
    },
    topLangs: {
      kicker: "PRINCIPAIS LINGUAGENS",
      ownRepos: "REPOSITÓRIOS PRÓPRIOS",
      affiliations: {
        OWNER: "PRÓPRIOS",
        COLLABORATOR: "COLABORAÇÃO",
        ORGANIZATION_MEMBER: "ORG",
      },
      empty: "Nenhuma linguagem encontrada para os filtros aplicados.",
    },
    streak: {
      kicker: "CONSISTÊNCIA NO GITHUB",
      last12Months: "ÚLTIMOS 12 MESES",
      totalLabel: "CONTRIBUIÇÕES (12M)",
      currentLabel: "SEQUÊNCIA ATUAL",
      longestLabel: "MAIOR SEQUÊNCIA",
      daySingular: "dia",
      dayPlural: "dias",
      noActiveStreak: "Sem sequência ativa",
      noContributions: "Sem contribuições no período",
    },
    error: {
      kicker: "TELEMETRIA INDISPONÍVEL",
      codes: {
        BAD_REQUEST: "BAD REQUEST",
        NOT_FOUND: "NOT FOUND",
        RATE_LIMIT: "RATE LIMIT",
        CONFIG_ERROR: "CONFIG ERROR",
        UPSTREAM_ERROR: "UPSTREAM ERROR",
      },
      fallbackMessage: "Erro inesperado ao gerar o cartão.",
      defaultHint:
        "Tente novamente em alguns minutos ou verifique os parâmetros informados.",
    },
  },
  en: {
    pin: {
      kicker: "REPOSITORY · GITHUB",
      archived: "ARCHIVED",
      openSourcePrefix: "OPEN SOURCE · ",
      publicRepo: "PUBLIC REPOSITORY",
      noDescription: "No description provided.",
      starsLabel: "stars",
      forksLabel: "forks",
    },
    topLangs: {
      kicker: "TOP LANGUAGES",
      ownRepos: "OWN REPOSITORIES",
      affiliations: {
        OWNER: "OWN",
        COLLABORATOR: "COLLAB",
        ORGANIZATION_MEMBER: "ORG",
      },
      empty: "No languages found for the selected filters.",
    },
    streak: {
      kicker: "GITHUB CONSISTENCY",
      last12Months: "LAST 12 MONTHS",
      totalLabel: "CONTRIBUTIONS (12M)",
      currentLabel: "CURRENT STREAK",
      longestLabel: "LONGEST STREAK",
      daySingular: "day",
      dayPlural: "days",
      noActiveStreak: "No active streak",
      noContributions: "No contributions in period",
    },
    error: {
      kicker: "TELEMETRY UNAVAILABLE",
      codes: {
        BAD_REQUEST: "BAD REQUEST",
        NOT_FOUND: "NOT FOUND",
        RATE_LIMIT: "RATE LIMIT",
        CONFIG_ERROR: "CONFIG ERROR",
        UPSTREAM_ERROR: "UPSTREAM ERROR",
      },
      fallbackMessage: "Unexpected error while generating the card.",
      defaultHint:
        "Please try again in a few minutes or check the requested parameters.",
    },
  },
};

/**
 * Resolves supported locale ("pt-br" default or "en").
 *
 * @param {string=} localeParam Raw locale query parameter.
 * @returns {"pt-br" | "en"} Normalized locale.
 */
export function getLocale(localeParam) {
  if (typeof localeParam === "string" && localeParam.toLowerCase() === "en") {
    return "en";
  }
  return "pt-br";
}

/**
 * Formats integer with locale thousands separator.
 *
 * @param {number} value Integer value.
 * @param {"pt-br" | "en"} locale Target locale.
 * @returns {string} Formatted integer.
 */
export function formatNumber(value, locale) {
  const num = Math.round(Number(value) || 0);
  const str = String(Math.abs(num));
  const sep = locale === "pt-br" ? "." : ",";
  const grouped = str.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return num < 0 ? `-${grouped}` : grouped;
}

/**
 * Formats percentage with 1 decimal place using locale decimal separator.
 *
 * @param {number} value Percentage value in [0, 100].
 * @param {"pt-br" | "en"} locale Target locale.
 * @returns {string} Formatted percentage string.
 */
export function formatPercent(value, locale) {
  const fixed = Number(value || 0).toFixed(1);
  return locale === "pt-br" ? `${fixed.replace(".", ",")}%` : `${fixed}%`;
}

/**
 * Formats an ISO YYYY-MM-DD date concisely.
 *
 * @param {string} isoDate ISO date string.
 * @param {"pt-br" | "en"} locale Target locale.
 * @param {boolean} includeYear Whether to include 4-digit year.
 * @returns {string} Formatted date.
 */
function formatSingleDate(isoDate, locale, includeYear) {
  const [year, monthStr, dayStr] = isoDate.split("-");
  const monthIdx = parseInt(monthStr, 10) - 1;
  const day = parseInt(dayStr, 10);

  if (locale === "pt-br") {
    const month = PT_MONTHS[monthIdx] || monthStr;
    return includeYear ? `${day} ${month} ${year}` : `${day} ${month}`;
  }
  const month = EN_MONTHS[monthIdx] || monthStr;
  return includeYear ? `${month} ${day}, ${year}` : `${month} ${day}`;
}

/**
 * Formats a date range cleanly in editorial style.
 *
 * @param {string | null} startISO Start date ISO.
 * @param {string | null} endISO End date ISO.
 * @param {"pt-br" | "en"} locale Target locale.
 * @param {string=} todayISO Reference today ISO date.
 * @returns {string} Formatted range string.
 */
export function formatDateRange(startISO, endISO, locale, todayISO) {
  if (!startISO || !endISO) {
    return "";
  }
  const refYear = todayISO
    ? todayISO.slice(0, 4)
    : new Date().toISOString().slice(0, 4);
  const startYear = startISO.slice(0, 4);
  const endYear = endISO.slice(0, 4);

  if (startISO === endISO) {
    return formatSingleDate(startISO, locale, true);
  }

  const sameStartEndYear = startYear === endYear;
  const includeStartYear = !sameStartEndYear || startYear !== refYear;
  const startFormatted = formatSingleDate(startISO, locale, includeStartYear);
  const endFormatted = formatSingleDate(endISO, locale, true);
  return `${startFormatted} – ${endFormatted}`;
}
