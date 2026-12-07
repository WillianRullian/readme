// @ts-check

const MS_PER_DAY = 86400000;
const MS_PER_MINUTE = 60000;

/**
 * Resolves today's ISO date string (YYYY-MM-DD) shifted by tzOffsetMinutes.
 *
 * @param {number=} nowMs Epoch milliseconds.
 * @param {number=} tzOffsetMinutes Offset from UTC in minutes (e.g. -180 for BRT).
 * @returns {string} Date in YYYY-MM-DD format.
 */
export function getTodayISO(nowMs = Date.now(), tzOffsetMinutes = 0) {
  return new Date(nowMs + tzOffsetMinutes * MS_PER_MINUTE)
    .toISOString()
    .slice(0, 10);
}

/**
 * Shifts an ISO YYYY-MM-DD date string by deltaDays in UTC.
 *
 * @param {string} isoDate Base ISO date.
 * @param {number} deltaDays Days to shift.
 * @returns {string} Shifted ISO date.
 */
function shiftISODate(isoDate, deltaDays) {
  const utcMs = Date.parse(`${isoDate}T00:00:00Z`);
  return new Date(utcMs + deltaDays * MS_PER_DAY).toISOString().slice(0, 10);
}

/**
 * Checks whether currDate is exactly one calendar day after prevDate.
 *
 * @param {string} prevDate Earlier date (YYYY-MM-DD).
 * @param {string} currDate Later date (YYYY-MM-DD).
 * @returns {boolean} True when consecutive.
 */
function isConsecutiveDay(prevDate, currDate) {
  return shiftISODate(prevDate, 1) === currDate;
}

/**
 * Computes total contributions, active days, current streak (with 1-day grace period),
 * and longest streak from a contribution calendar.
 *
 * @param {{ date: string, contributionCount: number }[]} days Calendar days.
 * @param {string=} todayISO Reference today ISO date.
 * @param {number=} totalOverride Optional pre-aggregated totalContributions from GitHub.
 * @returns {{
 *   totalContributions: number,
 *   activeDays: number,
 *   currentStreak: { length: number, start: string | null, end: string | null },
 *   longestStreak: { length: number, start: string | null, end: string | null },
 *   rangeStart: string | null,
 *   rangeEnd: string | null
 * }} Computed streak metrics.
 */
export function calculateStreakMetrics(
  days,
  todayISO = getTodayISO(),
  totalOverride,
) {
  const orderedDays = [...(days || [])]
    .filter((d) => d && typeof d.date === "string" && d.date <= todayISO)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (orderedDays.length === 0) {
    return {
      totalContributions:
        typeof totalOverride === "number" ? totalOverride : 0,
      activeDays: 0,
      currentStreak: { length: 0, start: null, end: null },
      longestStreak: { length: 0, start: null, end: null },
      rangeStart: null,
      rangeEnd: null,
    };
  }

  let totalContributions = 0;
  let activeDays = 0;
  /** @type {{ length: number, start: string | null, end: string | null }} */
  let longestStreak = { length: 0, start: null, end: null };
  let runLength = 0;
  /** @type {string | null} */
  let runStart = null;
  /** @type {string | null} */
  let prevActiveDate = null;

  for (const day of orderedDays) {
    const count = Number(day.contributionCount) || 0;
    totalContributions += count;

    if (count > 0) {
      activeDays += 1;
      if (prevActiveDate && isConsecutiveDay(prevActiveDate, day.date)) {
        runLength += 1;
      } else {
        runLength = 1;
        runStart = day.date;
      }
      prevActiveDate = day.date;

      if (runLength >= longestStreak.length) {
        longestStreak = {
          length: runLength,
          start: runStart,
          end: day.date,
        };
      }
    } else {
      runLength = 0;
      runStart = null;
      prevActiveDate = null;
    }
  }

  const yesterdayISO = shiftISODate(todayISO, -1);
  let tailIndex = orderedDays.length - 1;
  if (
    orderedDays[tailIndex].date === todayISO &&
    (Number(orderedDays[tailIndex].contributionCount) || 0) === 0
  ) {
    tailIndex -= 1;
  }

  /** @type {{ length: number, start: string | null, end: string | null }} */
  let currentStreak = { length: 0, start: null, end: null };

  if (
    tailIndex >= 0 &&
    (Number(orderedDays[tailIndex].contributionCount) || 0) > 0 &&
    (orderedDays[tailIndex].date === todayISO ||
      orderedDays[tailIndex].date === yesterdayISO)
  ) {
    const endDate = orderedDays[tailIndex].date;
    let startDate = endDate;
    let length = 1;

    for (let i = tailIndex - 1; i >= 0; i -= 1) {
      const day = orderedDays[i];
      if (
        (Number(day.contributionCount) || 0) > 0 &&
        isConsecutiveDay(day.date, startDate)
      ) {
        startDate = day.date;
        length += 1;
      } else {
        break;
      }
    }

    currentStreak = {
      length,
      start: startDate,
      end: endDate,
    };
  }

  return {
    totalContributions:
      typeof totalOverride === "number" ? totalOverride : totalContributions,
    activeDays,
    currentStreak,
    longestStreak,
    rangeStart: orderedDays[0].date,
    rangeEnd: orderedDays[orderedDays.length - 1].date,
  };
}
