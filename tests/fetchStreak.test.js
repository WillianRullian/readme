// @ts-check

import { afterEach, describe, expect, it } from "@jest/globals";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { calculateStreakMetrics, fetchStreak } from "../src/fetchers/streak.js";

const mock = new MockAdapter(axios);

afterEach(() => {
  mock.reset();
});

/**
 * Generates sequential calendar days ending at endDateISO.
 *
 * @param {string} startDateISO Start date in YYYY-MM-DD.
 * @param {number[]} counts Daily contribution counts.
 * @returns {{ date: string, contributionCount: number }[]} Contribution days.
 */
const makeDays = (startDateISO, counts) => {
  const start = new Date(`${startDateISO}T00:00:00Z`).getTime();
  return counts.map((contributionCount, idx) => {
    const date = new Date(start + idx * 86400000).toISOString().slice(0, 10);
    return { date, contributionCount };
  });
};

describe("calculateStreakMetrics", () => {
  it("should calculate an active streak ending today", () => {
    const days = makeDays("2026-11-16", [1, 0, 2, 3, 1, 4, 2]);
    const result = calculateStreakMetrics(days, "2026-11-22");

    expect(result).toStrictEqual({
      totalContributions: 13,
      activeDays: 6,
      currentStreak: {
        length: 5,
        start: "2026-11-18",
        end: "2026-11-22",
      },
      longestStreak: {
        length: 5,
        start: "2026-11-18",
        end: "2026-11-22",
      },
      rangeStart: "2026-11-16",
      rangeEnd: "2026-11-22",
    });
  });

  it("should preserve current streak during today's grace period when yesterday was active", () => {
    const days = makeDays("2026-11-16", [0, 3, 2, 1, 4, 5, 0]);
    const result = calculateStreakMetrics(days, "2026-11-22");

    expect(result.currentStreak).toStrictEqual({
      length: 5,
      start: "2026-11-17",
      end: "2026-11-21",
    });
    expect(result.longestStreak).toStrictEqual({
      length: 5,
      start: "2026-11-17",
      end: "2026-11-21",
    });
  });

  it("should reset current streak to 0 when both today and yesterday have 0 contributions", () => {
    const days = makeDays("2026-11-15", [2, 3, 4, 1, 0, 0, 0, 0]);
    const result = calculateStreakMetrics(days, "2026-11-22");

    expect(result.currentStreak).toStrictEqual({
      length: 0,
      start: null,
      end: null,
    });
    expect(result.longestStreak).toStrictEqual({
      length: 4,
      start: "2026-11-15",
      end: "2026-11-18",
    });
    expect(result.totalContributions).toBe(10);
    expect(result.activeDays).toBe(4);
  });

  it("should handle empty calendar or zero contributions gracefully", () => {
    expect(calculateStreakMetrics([], "2026-11-22")).toStrictEqual({
      totalContributions: 0,
      activeDays: 0,
      currentStreak: { length: 0, start: null, end: null },
      longestStreak: { length: 0, start: null, end: null },
      rangeStart: null,
      rangeEnd: null,
    });

    const zeroDays = makeDays("2026-11-20", [0, 0, 0]);
    expect(calculateStreakMetrics(zeroDays, "2026-11-22")).toStrictEqual({
      totalContributions: 0,
      activeDays: 0,
      currentStreak: { length: 0, start: null, end: null },
      longestStreak: { length: 0, start: null, end: null },
      rangeStart: "2026-11-20",
      rangeEnd: "2026-11-22",
    });
  });

  it("should not merge non-consecutive omitted dates and should ignore future dates", () => {
    const sparseAndFutureDays = [
      { date: "2026-11-18", contributionCount: 2 },
      { date: "2026-11-19", contributionCount: 1 },
      { date: "2026-11-22", contributionCount: 3 },
      { date: "2026-11-23", contributionCount: 9 },
    ];
    const result = calculateStreakMetrics(sparseAndFutureDays, "2026-11-22");

    expect(result).toStrictEqual({
      totalContributions: 6,
      activeDays: 3,
      currentStreak: {
        length: 1,
        start: "2026-11-22",
        end: "2026-11-22",
      },
      longestStreak: {
        length: 2,
        start: "2026-11-18",
        end: "2026-11-19",
      },
      rangeStart: "2026-11-18",
      rangeEnd: "2026-11-22",
    });
  });
});

describe("fetchStreak", () => {
  it("should fetch and calculate streak stats from GraphQL calendar", async () => {
    const calendarDays = makeDays("2026-11-16", [1, 0, 2, 4, 1, 2, 3]);
    mock.onPost("https://api.github.com/graphql").reply(200, {
      data: {
        user: {
          name: "Willian",
          login: "WillianRullian",
          contributionsCollection: {
            contributionCalendar: {
              totalContributions: 98,
              weeks: [
                { contributionDays: calendarDays.slice(0, 4) },
                { contributionDays: calendarDays.slice(4) },
              ],
            },
          },
        },
      },
    });

    const data = await fetchStreak("WillianRullian", "2026-11-22");
    expect(data).toStrictEqual({
      name: "Willian",
      totalContributions: 98,
      activeDays: 6,
      currentStreak: {
        length: 5,
        start: "2026-11-18",
        end: "2026-11-22",
      },
      longestStreak: {
        length: 5,
        start: "2026-11-18",
        end: "2026-11-22",
      },
      rangeStart: "2026-11-16",
      rangeEnd: "2026-11-22",
    });
  });

  it("should throw MissingParamError when username is missing", async () => {
    await expect(fetchStreak("")).rejects.toThrow(
      'Missing params "username" make sure you pass the parameters in URL',
    );
  });

  it("should throw CustomError when user is not found", async () => {
    mock.onPost("https://api.github.com/graphql").reply(200, {
      errors: [
        {
          type: "NOT_FOUND",
          message: "Could not resolve to a User with the login of 'nobody'.",
        },
      ],
    });

    await expect(fetchStreak("nobody")).rejects.toThrow(
      "Could not resolve to a User with the login of 'nobody'.",
    );
  });

  it("should fallback to login when user name is null", async () => {
    const calendarDays = makeDays("2026-11-22", [2]);
    mock.onPost("https://api.github.com/graphql").reply(200, {
      data: {
        user: {
          name: null,
          login: "willian-dev",
          contributionsCollection: {
            contributionCalendar: {
              totalContributions: 2,
              weeks: [{ contributionDays: calendarDays }],
            },
          },
        },
      },
    });

    const data = await fetchStreak("willian-dev", "2026-11-22");
    expect(data.name).toBe("willian-dev");
  });

  it("should throw CustomError on unexpected HTTP/API payload without user data", async () => {
    mock.onPost("https://api.github.com/graphql").reply(200, {
      message: "Bad credentials",
    });

    await expect(fetchStreak("WillianRullian")).rejects.toThrow(
      "Bad credentials",
    );
  });

  it("should throw fallback CustomError when GraphQL error has no message", async () => {
    mock.onPost("https://api.github.com/graphql").reply(200, {
      errors: [{ type: "INTERNAL" }],
    });

    await expect(fetchStreak("WillianRullian")).rejects.toThrow(
      "Something went wrong while trying to retrieve streak data using the GraphQL API.",
    );
  });
});
