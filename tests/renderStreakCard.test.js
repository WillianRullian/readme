// @ts-check

import { describe, expect, it } from "@jest/globals";
import { getByTestId, queryByTestId } from "@testing-library/dom";
import "@testing-library/jest-dom";
import { cssToObject } from "@uppercod/css-to-object";
import { renderStreakCard } from "../src/cards/streak.js";

const sampleStreak = {
  name: "Willian",
  totalContributions: 1250,
  activeDays: 140,
  currentStreak: {
    length: 5,
    start: "2026-11-18",
    end: "2026-11-22",
  },
  longestStreak: {
    length: 14,
    start: "2026-08-01",
    end: "2026-08-14",
  },
  rangeStart: "2025-11-22",
  rangeEnd: "2026-11-22",
};

describe("Test renderStreakCard", () => {
  it("should render correctly in English by default", () => {
    document.body.innerHTML = renderStreakCard(sampleStreak);

    expect(queryByTestId(document.body, "header")).toHaveTextContent(
      "Contribution Streak",
    );
    expect(getByTestId(document.body, "total-contributions")).toHaveTextContent(
      "1.3k",
    );
    expect(getByTestId(document.body, "current-streak")).toHaveTextContent(
      "5 days",
    );
    expect(getByTestId(document.body, "longest-streak")).toHaveTextContent(
      "14 days",
    );
    expect(document.querySelector("svg")?.getAttribute("aria-labelledby")).toBe(
      "descId",
    );
    expect(document.querySelector("title")).not.toBeNull();
    expect(document.querySelector("desc")).not.toBeNull();
    expect(document.querySelector("style")?.textContent).toContain(
      "prefers-reduced-motion: reduce",
    );
  });

  it("should render correctly in pt-br with singular and plural day labels", () => {
    document.body.innerHTML = renderStreakCard(
      {
        ...sampleStreak,
        totalContributions: 98,
        currentStreak: { length: 1, start: "2026-11-22", end: "2026-11-22" },
        longestStreak: { length: 5, start: "2026-11-01", end: "2026-11-05" },
      },
      { locale: "pt-br" },
    );

    expect(queryByTestId(document.body, "header")).toHaveTextContent(
      "Consistência de Contribuições",
    );
    expect(document.body.textContent).toContain("Contribuições");
    expect(document.body.textContent).toContain("Sequência Atual");
    expect(document.body.textContent).toContain("Maior Sequência");
    expect(getByTestId(document.body, "total-contributions")).toHaveTextContent(
      "98",
    );
    expect(getByTestId(document.body, "current-streak")).toHaveTextContent(
      "1 dia",
    );
    expect(getByTestId(document.body, "longest-streak")).toHaveTextContent(
      "5 dias",
    );
  });

  it("should support custom colors, border_radius, hide_border, hide_title, custom_title and disable_animations", () => {
    document.body.innerHTML = renderStreakCard(sampleStreak, {
      bg_color: "0D1117",
      title_color: "38BDF8",
      text_color: "C9D1D9",
      icon_color: "34D399",
      ring_color: "38BDF8",
      border_color: "30363D",
      border_radius: 10,
      hide_border: true,
      hide_title: true,
      custom_title: "Custom Streak",
      disable_animations: true,
    });

    const cardBg = getByTestId(document.body, "card-bg");
    expect(cardBg).toHaveAttribute("fill", "#0D1117");
    expect(cardBg).toHaveAttribute("stroke", "#30363D");
    expect(cardBg).toHaveAttribute("rx", "10");
    expect(cardBg).toHaveAttribute("stroke-opacity", "0");
    expect(queryByTestId(document.body, "header")).toBeNull();

    const styleTag = document.querySelector("style");
    const stylesObject = cssToObject(styleTag?.textContent || "");
    expect(stylesObject[":host"][".header "].fill.trim()).toBe("#38BDF8");
    expect(styleTag?.textContent).toContain(
      "animation-duration: 0s !important",
    );
  });

  it("should render zero streak state, single-day date range, clamped widths, and escaped HTML", () => {
    document.body.innerHTML = renderStreakCard(
      {
        name: "Willian",
        totalContributions: 1,
        activeDays: 1,
        currentStreak: { length: 0, start: null, end: null },
        longestStreak: {
          length: 1,
          start: "2026-11-22",
          end: "2026-11-22",
        },
        rangeStart: "2026-11-22",
        rangeEnd: "2026-11-22",
      },
      {
        card_width: 200,
        custom_title: "<script>alert(1)</script>",
        border_radius: /** @type {any} */ ('12"/><script>alert(1)</script>'),
      },
    );

    const svg = document.querySelector("svg");
    expect(svg).toHaveAttribute("width", "420");
    expect(document.querySelector(".streak-ring")).toBeNull();
    expect(getByTestId(document.body, "current-streak")).toHaveTextContent(
      "0 days",
    );
    expect(
      getByTestId(document.body, "current-streak-range"),
    ).toHaveTextContent("No activity");
    expect(
      getByTestId(document.body, "longest-streak-range"),
    ).toHaveTextContent("Nov 22, 26");
    expect(getByTestId(document.body, "card-bg")).toHaveAttribute("rx", "4.5");
    expect(document.querySelector("script")).toBeNull();
    expect(queryByTestId(document.body, "header")?.textContent).toBe(
      "<script>alert(1)</script>",
    );

    document.body.innerHTML = renderStreakCard(sampleStreak, {
      card_width: 2000,
    });
    expect(document.querySelector("svg")).toHaveAttribute("width", "1200");
  });
});
