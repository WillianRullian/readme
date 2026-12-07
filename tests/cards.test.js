import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { renderPinCard } from "../src/cards/pin.js";
import { renderTopLangsCard } from "../src/cards/top-langs.js";
import { renderStreakCard } from "../src/cards/streak.js";

const sampleNodulo = {
  name: "nodulo",
  owner: "nodulo-os",
  nameWithOwner: "nodulo-os/nodulo",
  description:
    "O NÓDULO é uma plataforma de inteligência artificial voltada a universidades, escolas, empresas e pessoas que valorizam autonomia digital.",
  isArchived: false,
  stargazerCount: 0,
  forkCount: 0,
  primaryLanguage: { name: "Go", color: "#00ADD8" },
  licenseSpdxId: "MIT",
  topics: ["golang", "ia", "nextjs", "ollama", "open-source"],
};

describe("card renderers", () => {
  it("renders /api/pin with topics, license tag, and hides 0 stars/forks by default", () => {
    const svg = renderPinCard(sampleNodulo, {
      theme: "dark",
      locale: "pt-br",
    });

    assert.ok(svg.includes('viewBox="0 0 880 176"'));
    assert.ok(svg.includes("nodulo-os / "));
    assert.ok(svg.includes(">nodulo<"));
    assert.ok(svg.includes("OPEN SOURCE · MIT"));
    assert.ok(svg.includes("golang"));
    assert.ok(svg.includes("ollama"));
    assert.ok(!svg.includes("data-testid=\"stars\""));
    assert.ok(!svg.includes("data-testid=\"forks\""));
    assert.ok(!svg.includes("<script"));
    assert.ok(!svg.includes("<foreignObject"));
  });

  it("renders /api/pin without topics, with stars/forks when >0, and archived badge", () => {
    const svg = renderPinCard(
      {
        ...sampleNodulo,
        description: null,
        isArchived: true,
        stargazerCount: 120,
        forkCount: 15,
        topics: [],
      },
      { theme: "light", locale: "en" },
    );

    assert.ok(svg.includes('viewBox="0 0 880 125"'));
    assert.ok(svg.includes("ARCHIVED"));
    assert.ok(svg.includes("No description provided."));
    assert.ok(svg.includes('data-testid="stars"'));
    assert.ok(svg.includes('data-testid="forks"'));
  });

  it("renders /api/top-langs in 3x2 grid for 6 languages and handles 1 and 0 languages", () => {
    const langs6 = [
      { name: "JavaScript", color: "#f1e05a", percent: 26.92 },
      { name: "Python", color: "#3572A5", percent: 21.89 },
      { name: "Java", color: "#b07219", percent: 17.07 },
      { name: "Go", color: "#00ADD8", percent: 16.38 },
      { name: "TypeScript", color: "#3178c6", percent: 14.18 },
      { name: "Dockerfile", color: "#384d54", percent: 3.55 },
    ];
    const svg6 = renderTopLangsCard(langs6, {
      theme: "dark",
      locale: "pt-br",
      ownerAffiliations: ["OWNER", "COLLABORATOR", "ORGANIZATION_MEMBER"],
    });
    assert.ok(svg6.includes('viewBox="0 0 880 184"'));
    assert.ok(svg6.includes("PRÓPRIOS · COLABORAÇÃO · ORG"));
    assert.ok(svg6.includes("26,9%"));
    assert.ok(svg6.includes("3,5%"));

    const svg1 = renderTopLangsCard(
      [{ name: "Python", color: "#3572A5", percent: 100 }],
      { theme: "light", locale: "en", ownerAffiliations: ["OWNER"] },
    );
    assert.ok(svg1.includes('viewBox="0 0 880 130"'));
    assert.ok(svg1.includes("OWN REPOSITORIES"));
    assert.ok(svg1.includes("100.0%"));

    const svg0 = renderTopLangsCard([], { theme: "dark", locale: "pt-br" });
    assert.ok(svg0.includes('viewBox="0 0 880 128"'));
    assert.ok(svg0.includes("Nenhuma linguagem encontrada"));
  });

  it("renders /api/streak in pt-br and en with zero and active states", () => {
    const svgActive = renderStreakCard(
      {
        totalContributions: 141,
        activeDays: 45,
        currentStreak: { length: 1, start: "2026-12-06", end: "2026-12-06" },
        longestStreak: { length: 3, start: "2026-11-14", end: "2026-11-16" },
        rangeStart: "2025-12-07",
        rangeEnd: "2026-12-07",
      },
      { theme: "dark", locale: "pt-br", todayISO: "2026-12-07" },
    );
    assert.ok(svgActive.includes('viewBox="0 0 880 200"'));
    assert.ok(svgActive.includes("CONSISTÊNCIA NO GITHUB"));
    assert.ok(svgActive.includes("141"));
    assert.ok(svgActive.includes("1 dia"));
    assert.ok(svgActive.includes(" dias<"));
    assert.ok(svgActive.includes("6 dez 2026"));

    const svgSingleLongest = renderStreakCard(
      {
        totalContributions: 1,
        activeDays: 1,
        currentStreak: { length: 1, start: "2026-12-07", end: "2026-12-07" },
        longestStreak: { length: 1, start: "2026-12-07", end: "2026-12-07" },
        rangeStart: "2026-12-07",
        rangeEnd: "2026-12-07",
      },
      { theme: "dark", locale: "pt-br", todayISO: "2026-12-07" },
    );
    assert.ok(svgSingleLongest.includes(" dia<"));

    const svgZero = renderStreakCard(
      {
        totalContributions: 0,
        activeDays: 0,
        currentStreak: { length: 0, start: null, end: null },
        longestStreak: { length: 0, start: null, end: null },
        rangeStart: null,
        rangeEnd: null,
      },
      { theme: "light", locale: "en", todayISO: "2026-12-07" },
    );
    assert.ok(svgZero.includes("No active streak"));
    assert.ok(svgZero.includes("No contributions in period"));
  });

  it("supports /api/pin option flags and compact width=440 across all cards", () => {
    const pinFlags = renderPinCard(sampleNodulo, {
      width: 440,
      showOwner: false,
      showTopics: false,
      showZeroStats: true,
    });
    assert.ok(pinFlags.includes('viewBox="0 0 440 '));
    assert.ok(!pinFlags.includes("nodulo-os / "));
    assert.ok(!pinFlags.includes("golang"));
    assert.ok(pinFlags.includes('data-testid="stars"'));
    assert.ok(pinFlags.includes('data-testid="forks"'));

    const langs440 = renderTopLangsCard(
      [
        { name: "TypeScript", color: "#3178c6", percent: 60 },
        { name: "Python", color: "#3572A5", percent: 40 },
      ],
      { width: 440, ownerAffiliations: ["OWNER", "COLLABORATOR"] },
    );
    assert.ok(langs440.includes('viewBox="0 0 440 '));
    assert.ok(langs440.includes("PRÓPRIOS · COLABORAÇÃO"));

    const streak440 = renderStreakCard(
      {
        totalContributions: 120,
        activeDays: 30,
        currentStreak: { length: 5, start: "2026-12-03", end: "2026-12-07" },
        longestStreak: { length: 10, start: "2026-11-01", end: "2026-11-10" },
        rangeStart: "2025-12-07",
        rangeEnd: "2026-12-07",
      },
      { width: 440, todayISO: "2026-12-07" },
    );
    assert.ok(streak440.includes('viewBox="0 0 440 200"'));
    assert.ok(streak440.includes("26px"));
  });
});
