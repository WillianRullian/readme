import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  LANGUAGE_COLORS,
  THEMES,
  contrastRatio,
  getTheme,
  resolveLanguageColor,
} from "../src/theme.js";

describe("theme tokens and WCAG 2.2 contrast", () => {
  it("defaults to dark theme and selects light theme explicitly", () => {
    assert.deepEqual(getTheme(), THEMES.dark);
    assert.deepEqual(getTheme("invalid"), THEMES.dark);
    assert.deepEqual(getTheme("LIGHT"), THEMES.light);
  });

  it("meets WCAG 2.2 AA (>= 4.5:1) for all text tokens in dark and light themes", () => {
    for (const [name, t] of Object.entries(THEMES)) {
      assert.ok(
        contrastRatio(t.fgPrimary, t.bgSurface) >= 4.5,
        `${name} fgPrimary on bgSurface`,
      );
      assert.ok(
        contrastRatio(t.fgPrimary, t.bgElevated) >= 4.5,
        `${name} fgPrimary on bgElevated`,
      );
      assert.ok(
        contrastRatio(t.fgBody, t.bgSurface) >= 4.5,
        `${name} fgBody on bgSurface`,
      );
      assert.ok(
        contrastRatio(t.fgBody, t.bgElevated) >= 4.5,
        `${name} fgBody on bgElevated`,
      );
      assert.ok(
        contrastRatio(t.fgMuted, t.bgSurface) >= 4.5,
        `${name} fgMuted on bgSurface`,
      );
      assert.ok(
        contrastRatio(t.fgMuted, t.bgElevated) >= 4.5,
        `${name} fgMuted on bgElevated`,
      );
      assert.ok(
        contrastRatio(t.accentPrimary, t.bgSurface) >= 4.5,
        `${name} accentPrimary on bgSurface`,
      );
      assert.ok(
        contrastRatio(t.accentPrimary, t.bgElevated) >= 4.5,
        `${name} accentPrimary on bgElevated`,
      );
      assert.ok(
        contrastRatio(t.accentSecondary, t.bgSurface) >= 4.5,
        `${name} accentSecondary on bgSurface`,
      );
      assert.ok(
        contrastRatio(t.accentSecondary, t.bgElevated) >= 4.5,
        `${name} accentSecondary on bgElevated`,
      );
      assert.ok(
        contrastRatio(t.accentSecondary, t.bgTopicPill) >= 4.5,
        `${name} accentSecondary on bgTopicPill`,
      );
      assert.ok(
        contrastRatio(t.dangerFg, t.bgSurface) >= 4.5,
        `${name} dangerFg on bgSurface`,
      );
      assert.ok(
        contrastRatio(t.dangerFg, t.dangerBg) >= 4.5,
        `${name} dangerFg on dangerBg`,
      );
    }
  });

  it("meets >= 4.3:1 contrast for all calibrated language colors on bgElevated", () => {
    for (const themeName of ["dark", "light"]) {
      const bg = THEMES[themeName].bgElevated;
      for (const [lang, hex] of Object.entries(LANGUAGE_COLORS[themeName])) {
        const ratio = contrastRatio(hex, bg);
        assert.ok(
          ratio >= 4.3,
          `${themeName} language ${lang} (${hex}) contrast=${ratio.toFixed(2)}`,
        );
      }
    }
  });

  it("falls back safely when an uncalibrated raw language hex fails contrast", () => {
    // Pale yellow on light #FFFFFF has ~1.27:1 contrast -> must fall back
    const resolvedLight = resolveLanguageColor("UnknownLang", "#f1e05a", "light");
    assert.equal(resolvedLight, LANGUAGE_COLORS.light.Other);

    // High-contrast raw color is preserved
    const resolvedDark = resolveLanguageColor("UnknownLang", "#38BDF8", "dark");
    assert.equal(resolvedDark, "#38BDF8");
  });
});
