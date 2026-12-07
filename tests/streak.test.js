import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculateStreakMetrics, getTodayISO } from "../src/streak.js";

const makeDays = (startDateISO, counts) => {
  const start = Date.parse(`${startDateISO}T00:00:00Z`);
  return counts.map((contributionCount, idx) => ({
    date: new Date(start + idx * 86400000).toISOString().slice(0, 10),
    contributionCount,
  }));
};

describe("streak calculation", () => {
  it("resolves todayISO respecting negative tz_offset (BRT -180)", () => {
    // 2026-12-07T01:30:00Z is 2026-12-06T22:30:00 in UTC-3
    const utcMs = Date.parse("2026-12-07T01:30:00Z");
    assert.equal(getTodayISO(utcMs, 0), "2026-12-07");
    assert.equal(getTodayISO(utcMs, -180), "2026-12-06");
  });

  it("calculates active streak ending today", () => {
    const days = makeDays("2026-12-01", [1, 0, 2, 3, 1, 4, 2]);
    const res = calculateStreakMetrics(days, "2026-12-07");

    assert.equal(res.totalContributions, 13);
    assert.equal(res.activeDays, 6);
    assert.deepEqual(res.currentStreak, {
      length: 5,
      start: "2026-12-03",
      end: "2026-12-07",
    });
    assert.deepEqual(res.longestStreak, {
      length: 5,
      start: "2026-12-03",
      end: "2026-12-07",
    });
  });

  it("preserves current streak during today grace period when yesterday was active", () => {
    const days = makeDays("2026-12-01", [0, 3, 2, 1, 4, 5, 0]);
    const res = calculateStreakMetrics(days, "2026-12-07");

    assert.deepEqual(res.currentStreak, {
      length: 5,
      start: "2026-12-02",
      end: "2026-12-06",
    });
  });

  it("resets current streak when today and yesterday have 0 contributions", () => {
    const days = makeDays("2026-12-01", [2, 3, 4, 1, 0, 0, 0]);
    const res = calculateStreakMetrics(days, "2026-12-07");

    assert.deepEqual(res.currentStreak, { length: 0, start: null, end: null });
    assert.deepEqual(res.longestStreak, {
      length: 4,
      start: "2026-12-01",
      end: "2026-12-04",
    });
  });

  it("breaks streaks across omitted dates, ignores future days, and keeps latest tie", () => {
    const days = [
      { date: "2026-12-01", contributionCount: 2 },
      { date: "2026-12-02", contributionCount: 1 },
      { date: "2026-12-06", contributionCount: 3 },
      { date: "2026-12-07", contributionCount: 1 },
      { date: "2026-12-08", contributionCount: 9 },
    ];
    const res = calculateStreakMetrics(days, "2026-12-07");

    assert.equal(res.totalContributions, 7);
    assert.deepEqual(res.currentStreak, {
      length: 2,
      start: "2026-12-06",
      end: "2026-12-07",
    });
    assert.deepEqual(res.longestStreak, {
      length: 2,
      start: "2026-12-06",
      end: "2026-12-07",
    });
  });

  it("handles empty calendar gracefully", () => {
    const res = calculateStreakMetrics([], "2026-12-07");
    assert.deepEqual(res, {
      totalContributions: 0,
      activeDays: 0,
      currentStreak: { length: 0, start: null, end: null },
      longestStreak: { length: 0, start: null, end: null },
      rangeStart: null,
      rangeEnd: null,
    });
  });
});
