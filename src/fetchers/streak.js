// @ts-check

import { retryer } from "../common/retryer.js";
import { logger } from "../common/log.js";
import { CustomError, MissingParamError } from "../common/error.js";
import { wrapTextMultiline } from "../common/fmt.js";
import { request } from "../common/http.js";

const MS_PER_DAY = 86400000;

/**
 * GraphQL fetcher for user contribution calendar.
 *
 * @param {{ login: string }} variables Query variables.
 * @param {string} token GitHub API token.
 * @returns {Promise<import("axios").AxiosResponse>} GraphQL response.
 */
const fetcher = (variables, token) => {
  return request(
    {
      query: `
        query userStreak($login: String!) {
          user(login: $login) {
            name
            login
            contributionsCollection {
              contributionCalendar {
                totalContributions
                weeks {
                  contributionDays {
                    date
                    contributionCount
                  }
                }
              }
            }
          }
        }
      `,
      variables,
    },
    {
      Authorization: `bearer ${token}`,
    },
  );
};

/**
 * Shifts an ISO YYYY-MM-DD date string by a given number of days in UTC.
 *
 * @param {string} isoDate Date string in YYYY-MM-DD format.
 * @param {number} deltaDays Number of days to add (can be negative).
 * @returns {string} Shifted ISO date string.
 */
const shiftISODate = (isoDate, deltaDays) => {
  const utcMs = Date.parse(`${isoDate}T00:00:00Z`);
  return new Date(utcMs + deltaDays * MS_PER_DAY).toISOString().slice(0, 10);
};

/**
 * Checks whether currDate is exactly one calendar day after prevDate.
 *
 * @param {string} prevDate Previous ISO date string.
 * @param {string} currDate Current ISO date string.
 * @returns {boolean} True when dates are consecutive.
 */
const isConsecutiveDay = (prevDate, currDate) => {
  return shiftISODate(prevDate, 1) === currDate;
};

/**
 * Computes total contributions, active days, current streak (with 1-day grace period),
 * and longest streak from contribution calendar days.
 *
 * @param {{ date: string, contributionCount: number }[]} days Calendar days.
 * @param {string=} todayISO Reference date in YYYY-MM-DD (UTC).
 * @returns {import("./types").StreakData} Calculated streak metrics.
 */
const calculateStreakMetrics = (
  days,
  todayISO = new Date().toISOString().slice(0, 10),
) => {
  const orderedDays = [...(days || [])]
    .filter((day) => day && day.date && day.date <= todayISO)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (orderedDays.length === 0) {
    return {
      totalContributions: 0,
      activeDays: 0,
      currentStreak: { length: 0, start: null, end: null },
      longestStreak: { length: 0, start: null, end: null },
      rangeStart: null,
      rangeEnd: null,
    };
  }

  let totalContributions = 0;
  let activeDays = 0;
  /** @type {import("./types").StreakRange} */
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

  /** @type {import("./types").StreakRange} */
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
    totalContributions,
    activeDays,
    currentStreak,
    longestStreak,
    rangeStart: orderedDays[0].date,
    rangeEnd: orderedDays[orderedDays.length - 1].date,
  };
};

/**
 * Fetches contribution calendar data for a GitHub user and computes streak metrics.
 *
 * @param {string} username GitHub username.
 * @param {string=} todayISO Optional reference date override (YYYY-MM-DD).
 * @returns {Promise<import("./types").StreakData>} User streak metrics.
 */
const fetchStreak = async (username, todayISO) => {
  if (!username) {
    throw new MissingParamError(["username"]);
  }

  const res = await retryer(fetcher, { login: username });

  if (res.data.errors) {
    logger.error(res.data.errors);
    if (res.data.errors[0].type === "NOT_FOUND") {
      throw new CustomError(
        res.data.errors[0].message || "Could not fetch user.",
        CustomError.USER_NOT_FOUND,
      );
    }
    if (res.data.errors[0].message) {
      throw new CustomError(
        wrapTextMultiline(res.data.errors[0].message, 90, 1)[0],
        res.statusText,
      );
    }
    throw new CustomError(
      "Something went wrong while trying to retrieve streak data using the GraphQL API.",
      CustomError.GRAPHQL_ERROR,
    );
  }

  const user = res.data?.data?.user;
  const calendar = user?.contributionsCollection?.contributionCalendar;
  if (!user || !calendar) {
    throw new CustomError(
      res.data?.message ||
        "Something went wrong while trying to retrieve streak data using the GraphQL API.",
      CustomError.GRAPHQL_ERROR,
    );
  }

  const days = (calendar.weeks || []).flatMap(
    (week) => week.contributionDays || [],
  );
  const metrics = calculateStreakMetrics(days, todayISO);

  return {
    name: user.name || user.login,
    ...metrics,
    totalContributions:
      typeof calendar.totalContributions === "number"
        ? calendar.totalContributions
        : metrics.totalContributions,
  };
};

export { calculateStreakMetrics, fetchStreak };
export default fetchStreak;
