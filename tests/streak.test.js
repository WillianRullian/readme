// @ts-check

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import streak from "../api/streak.js";
import { renderStreakCard } from "../src/cards/streak.js";
import { CACHE_TTL, DURATIONS } from "../src/common/cache.js";
import { renderError } from "../src/common/render.js";

const mock = new MockAdapter(axios);

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-11-22T12:00:00Z"));
});

afterEach(() => {
  jest.useRealTimers();
  mock.reset();
});

const calendarPayload = {
  data: {
    user: {
      name: "Willian",
      login: "WillianRullian",
      contributionsCollection: {
        contributionCalendar: {
          totalContributions: 42,
          weeks: [
            {
              contributionDays: [
                { date: "2026-11-20", contributionCount: 2 },
                { date: "2026-11-21", contributionCount: 3 },
                { date: "2026-11-22", contributionCount: 1 },
              ],
            },
          ],
        },
      },
    },
  },
};

describe("Test /api/streak", () => {
  it("should return SVG and proper cache headers on valid request", async () => {
    const req = {
      query: {
        username: "WillianRullian",
        locale: "pt-br",
      },
    };
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };
    mock.onPost("https://api.github.com/graphql").reply(200, calendarPayload);

    await streak(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.setHeader).toHaveBeenCalledWith(
      "Cache-Control",
      `max-age=${CACHE_TTL.STREAK_CARD.DEFAULT}, ` +
        `s-maxage=${CACHE_TTL.STREAK_CARD.DEFAULT}, ` +
        `stale-while-revalidate=${DURATIONS.ONE_DAY}`,
    );
    const svg = res.send.mock.calls[0][0];
    expect(svg).toContain("<svg");
    expect(svg).toContain("Consist&#234;ncia de Contribui&#231;&#245;es");
    expect(svg).toContain("Contribuições");
    expect(svg).toBe(
      renderStreakCard(
        {
          name: "Willian",
          totalContributions: 42,
          activeDays: 3,
          currentStreak: {
            length: 3,
            start: "2026-11-20",
            end: "2026-11-22",
          },
          longestStreak: {
            length: 3,
            start: "2026-11-20",
            end: "2026-11-22",
          },
          rangeStart: "2026-11-20",
          rangeEnd: "2026-11-22",
        },
        { locale: "pt-br" },
      ),
    );
  });

  it("should render error card on invalid locale", async () => {
    const req = {
      query: {
        username: "WillianRullian",
        locale: "invalid_locale",
      },
    };
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };

    await streak(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message: "Something went wrong",
        secondaryMessage: "Locale not found",
      }),
    );
  });

  it("should render error card when username is missing", async () => {
    const req = {
      query: {},
    };
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };

    await streak(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send.mock.calls[0][0]).toContain("Missing params");
  });

  it("should render error card when user is not found", async () => {
    const req = {
      query: {
        username: "nonexistent-user-xyz",
      },
    };
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };
    mock.onPost("https://api.github.com/graphql").reply(200, {
      errors: [
        {
          type: "NOT_FOUND",
          message: "Could not fetch user",
        },
      ],
    });

    await streak(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message: "Could not fetch user",
        secondaryMessage:
          "Make sure the provided username is not an organization",
      }),
    );
  });

  it("should safely handle array locale and unknown theme without throwing", async () => {
    const req = {
      query: {
        username: "WillianRullian",
        locale: ["en", "pt-br"],
        theme: "nonexistent_theme",
      },
    };
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };

    await streak(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message: "Something went wrong",
        secondaryMessage: "Locale not found",
      }),
    );
  });

  it("should reject malicious border_radius payload to prevent SVG XSS", async () => {
    const req = {
      query: {
        username: "WillianRullian",
        border_radius: '10"/><script>alert(1)</script><rect x="0',
      },
    };
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };
    mock.onPost("https://api.github.com/graphql").reply(200, calendarPayload);

    await streak(req, res);

    const svg = res.send.mock.calls[0][0];
    expect(svg).not.toContain("<script>");
    expect(svg).toContain('rx="4.5"');
  });
});
