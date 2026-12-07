import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  escapeXml,
  renderErrorCard,
  truncateText,
  wrapText,
} from "../src/svg.js";
import { getTheme } from "../src/theme.js";

describe("svg utilities and error card", () => {
  it("escapes XML special characters and strips invalid XML 1.0 control chars", () => {
    const escaped = escapeXml(`<script>"alert('x&y')"</script>\u0000\u001F`);
    assert.equal(
      escaped,
      "&lt;script&gt;&quot;alert(&#39;x&amp;y&#39;)&quot;&lt;/script&gt;",
    );
    assert.ok(!escaped.includes("<"));
    assert.ok(!escaped.includes(">"));
    assert.ok(!escaped.includes("\u0000"));
  });

  it("wraps text by word boundaries and truncates overflow cleanly", () => {
    const lines = wrapText(
      "Plataforma de inteligência artificial orientada à soberania de dados para universidades e empresas.",
      48,
      2,
    );
    assert.equal(lines.length, 2);
    assert.ok(lines[0].length <= 48);
    assert.ok(lines[1].endsWith("…"));
    assert.equal(truncateText("abcdef", 4), "abc…");
  });

  it("renders GitHub-safe error card without scripts, foreignObject, or upstream links", () => {
    const svg = renderErrorCard({
      code: "NOT_FOUND",
      message: "Repositório não encontrado <script>alert(1)</script>",
      hint: "Verifique os parâmetros informados.",
      theme: getTheme("dark"),
      locale: "pt-br",
    });

    assert.ok(svg.includes("<svg"));
    assert.ok(svg.includes('role="img"'));
    assert.ok(svg.includes("<title"));
    assert.ok(svg.includes("<desc"));
    assert.ok(svg.includes("TELEMETRIA INDISPONÍVEL"));
    assert.ok(svg.includes("NOT FOUND"));
    assert.ok(!svg.includes("<script"));
    assert.ok(!svg.includes("<foreignObject"));
    assert.ok(!svg.includes("anuraghazra"));
    assert.ok(!svg.includes("tiny.one"));
  });
});
