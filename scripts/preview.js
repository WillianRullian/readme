import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderPinCard } from "../src/cards/pin.js";
import { renderTopLangsCard } from "../src/cards/top-langs.js";
import { renderStreakCard } from "../src/cards/streak.js";
import { renderErrorCard } from "../src/svg.js";
import { getTheme } from "../src/theme.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROFILE_DIR = path.resolve(__dirname, "../../WillianRullian");
const PORT = Number(process.env.PREVIEW_PORT || 8766);

const FIXTURE_NODULO = {
  name: "nodulo",
  owner: "nodulo-os",
  nameWithOwner: "nodulo-os/nodulo",
  description:
    "O NÓDULO é uma plataforma de inteligência artificial em preparação para publicação comunitária, voltada a universidades, escolas, empresas e pessoas que valorizam autonomia digital.",
  isArchived: false,
  stargazerCount: 0,
  forkCount: 0,
  primaryLanguage: { name: "Go", color: "#00ADD8" },
  licenseSpdxId: "MIT",
  topics: ["golang", "ia", "nextjs", "ollama", "open-source"],
};

const FIXTURE_LANGS_6 = [
  { name: "JavaScript", color: "#f1e05a", percent: 26.92 },
  { name: "Python", color: "#3572A5", percent: 21.89 },
  { name: "Java", color: "#b07219", percent: 17.07 },
  { name: "Go", color: "#00ADD8", percent: 16.38 },
  { name: "TypeScript", color: "#3178c6", percent: 14.18 },
  { name: "Dockerfile", color: "#384d54", percent: 3.55 },
];

const FIXTURE_STREAK = {
  totalContributions: 141,
  activeDays: 52,
  currentStreak: { length: 4, start: "2026-12-04", end: "2026-12-07" },
  longestStreak: { length: 14, start: "2026-11-01", end: "2026-11-14" },
  rangeStart: "2025-12-07",
  rangeEnd: "2026-12-07",
};

function renderPreviewGallery() {
  const sections = ["dark", "light"].map((theme) => {
    const bg = theme === "dark" ? "#0D1117" : "#FFFFFF";
    const fg = theme === "dark" ? "#E6EDF3" : "#1F2328";
    const t = getTheme(theme);

    const cards = [
      renderPinCard(FIXTURE_NODULO, { theme, locale: "pt-br" }),
      renderPinCard(
        {
          ...FIXTURE_NODULO,
          name: "agente-pesquisa-local-com-nome-muito-longo-para-teste",
          description:
            "Sistema automatizado de avaliação contínua com múltiplos provedores e observabilidade determinística em ambiente local.",
          stargazerCount: 48,
          forkCount: 7,
          topics: [],
        },
        { theme, locale: "pt-br" },
      ),
      renderTopLangsCard(FIXTURE_LANGS_6, {
        theme,
        locale: "pt-br",
        ownerAffiliations: ["OWNER", "COLLABORATOR", "ORGANIZATION_MEMBER"],
      }),
      renderTopLangsCard(FIXTURE_LANGS_6.slice(0, 3), {
        theme,
        locale: "pt-br",
        ownerAffiliations: ["OWNER"],
      }),
      renderTopLangsCard(FIXTURE_LANGS_6.slice(0, 1), {
        theme,
        locale: "pt-br",
      }),
      renderTopLangsCard([], { theme, locale: "pt-br" }),
      renderStreakCard(FIXTURE_STREAK, {
        theme,
        locale: "pt-br",
        todayISO: "2026-12-07",
      }),
      renderStreakCard(
        {
          totalContributions: 382,
          activeDays: 140,
          currentStreak: { length: 120, start: "2026-08-10", end: "2026-12-07" },
          longestStreak: { length: 120, start: "2026-08-10", end: "2026-12-07" },
          rangeStart: "2025-12-07",
          rangeEnd: "2026-12-07",
        },
        { theme, locale: "pt-br", todayISO: "2026-12-07" },
      ),
      renderStreakCard(
        {
          totalContributions: 0,
          activeDays: 0,
          currentStreak: { length: 0, start: null, end: null },
          longestStreak: { length: 0, start: null, end: null },
          rangeStart: null,
          rangeEnd: null,
        },
        { theme, locale: "pt-br", todayISO: "2026-12-07" },
      ),
      renderErrorCard({
        code: "NOT_FOUND",
        message: "Repositório público não encontrado.",
        theme: t,
        locale: "pt-br",
      }),
    ];

    return `
      <section style="background:${bg};color:${fg};padding:32px 16px;">
        <div style="max-width:832px;margin:0 auto;display:flex;flex-direction:column;gap:16px;">
          <h2 style="margin:0;font-family:system-ui,sans-serif;">Theme: ${theme}</h2>
          ${cards
            .map(
              (svg, i) =>
                `<img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}" alt="Preview card ${i + 1} (${theme})" style="width:100%;height:auto;display:block;" />`,
            )
            .join("")}
        </div>
      </section>
    `;
  });

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>Cards Gallery Preview</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; }
    svg { width: 100%; height: auto; display: block; }
  </style>
</head>
<body>${sections.join("")}</body>
</html>`;
}

function renderProfilePreviewHtml(theme) {
  return `<!DOCTYPE html>
<html lang="pt-BR" data-theme="${theme}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WillianRullian Profile Preview (${theme})</title>
  <style>
    :root { --canvas:#0D1117; --fg:#E6EDF3; --border:#30363D; --code-bg:rgba(110,118,129,0.4); --row-alt:#161B22; --link:#58A6FF; }
    html[data-theme="light"] { --canvas:#FFFFFF; --fg:#1F2328; --border:#D0D7DE; --code-bg:rgba(175,184,193,0.2); --row-alt:#F6F8FA; --link:#0969DA; }
    * { box-sizing: border-box; }
    body { margin:0; background:var(--canvas); color:var(--fg); font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif; font-size:16px; line-height:1.5; }
    .markdown-body { max-width:896px; margin:0 auto; padding:24px 16px 48px; }
    @media (min-width:768px) { .markdown-body { padding:32px; } }
    h2 { font-size:1.5em; font-weight:600; padding-bottom:.3em; border-bottom:1px solid var(--border); margin:24px 0 16px; }
    p { margin:0 0 16px; }
    a { color:var(--link); text-decoration:none; }
    img { max-width:100%; height:auto; }
    code { padding:.2em .4em; font-size:85%; background:var(--code-bg); border-radius:6px; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; }
    table { border-collapse:collapse; width:max-content; max-width:100%; display:block; overflow:auto; margin-bottom:16px; }
    th, td { padding:6px 13px; border:1px solid var(--border); text-align:left; }
    tr:nth-child(2n) { background:var(--row-alt); }
    ul { padding-left:2em; margin:0 0 16px; }
    li + li { margin-top:.25em; }
  </style>
</head>
<body>
  <article id="app" class="markdown-body"></article>
  <script>
    const theme = "${theme}";
    function inlineFmt(s) {
      return s
        .replace(/\`([^\`]+)\`/g, "<code>$1</code>")
        .replace(/\\[([^\\]]+)\\]\\(([^)]+)\\)/g, '<a href="$2">$1</a>')
        .replace(/\\*\\*([^*]+)\\*\\*/g, "<strong>$1</strong>")
        .replace(/\\*([^*]+)\\*/g, "<em>$1</em>");
    }
    function renderMd(md) {
      const lines = md.split(/\\r?\\n/);
      const out = [];
      let inList = false, inTable = false, htmlDepth = 0;
      for (const line of lines) {
        const t = line.trim();
        if (htmlDepth > 0 || /^<(div|p)(\\s|>)/.test(t)) {
          if (inList) { out.push("</ul>"); inList = false; }
          if (inTable) { out.push("</tbody></table>"); inTable = false; }
          out.push(line);
          htmlDepth += (t.match(/<(div|p)(\\s|>)/g) || []).length - (t.match(/<\\/(div|p)>/g) || []).length;
          if (htmlDepth < 0) htmlDepth = 0;
          continue;
        }
        if (t.startsWith("## ")) {
          if (inList) { out.push("</ul>"); inList = false; }
          if (inTable) { out.push("</tbody></table>"); inTable = false; }
          out.push("<h2>" + inlineFmt(t.slice(3)) + "</h2>");
        } else if (t.startsWith("|")) {
          if (inList) { out.push("</ul>"); inList = false; }
          if (/^[:\\-\\s|]+$/.test(t)) continue;
          const cells = t.slice(1, -1).split("|").map(c => c.trim());
          if (!inTable) {
            inTable = true;
            out.push("<table><thead><tr>" + cells.map(c => "<th>" + inlineFmt(c) + "</th>").join("") + "</tr></thead><tbody>");
          } else {
            out.push("<tr>" + cells.map(c => "<td>" + inlineFmt(c) + "</td>").join("") + "</tr>");
          }
        } else if (t.startsWith("- ")) {
          if (inTable) { out.push("</tbody></table>"); inTable = false; }
          if (!inList) { out.push("<ul>"); inList = true; }
          out.push("<li>" + inlineFmt(t.slice(2)) + "</li>");
        } else if (t === "") {
          if (inList) { out.push("</ul>"); inList = false; }
          if (inTable) { out.push("</tbody></table>"); inTable = false; }
        } else {
          if (inList) { out.push("</ul>"); inList = false; }
          if (inTable) { out.push("</tbody></table>"); inTable = false; }
          out.push("<p>" + inlineFmt(t) + "</p>");
        }
      }
      if (inList) out.push("</ul>");
      if (inTable) out.push("</tbody></table>");
      return out.join("\\n");
    }

    fetch("/profile-readme")
      .then(r => r.text())
      .then(md => {
        const app = document.getElementById("app");
        app.innerHTML = renderMd(md);
        app.querySelectorAll("picture").forEach(pic => {
          const srcEl = pic.querySelector('source[media="(prefers-color-scheme: ' + theme + ')"]');
          const img = pic.querySelector("img");
          if (srcEl && img) {
            let url = srcEl.getAttribute("srcset");
            url = url.replace("https://readme-zeta-ten.vercel.app/api/", "/local-api/");
            img.src = url;
          }
          pic.querySelectorAll("source").forEach(s => s.remove());
        });
      });
  </script>
</body>
</html>`;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const theme = url.searchParams.get("theme") === "light" ? "light" : "dark";

  if (url.pathname === "/preview") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(renderPreviewGallery());
  }

  if (url.pathname === "/profile-preview") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(renderProfilePreviewHtml(theme));
  }

  if (url.pathname === "/profile-readme") {
    const md = fs.readFileSync(path.join(PROFILE_DIR, "README.md"), "utf8");
    res.writeHead(200, { "Content-Type": "text/markdown; charset=utf-8" });
    return res.end(md);
  }

  if (url.pathname.startsWith("/assets/")) {
    const file = path.join(PROFILE_DIR, "assets", path.basename(url.pathname));
    if (fs.existsSync(file)) {
      res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8" });
      return res.end(fs.readFileSync(file, "utf8"));
    }
  }

  if (url.pathname === "/local-api/pin") {
    res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8" });
    return res.end(renderPinCard(FIXTURE_NODULO, { theme, locale: "pt-br" }));
  }

  if (url.pathname === "/local-api/top-langs") {
    res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8" });
    return res.end(
      renderTopLangsCard(FIXTURE_LANGS_6, {
        theme,
        locale: "pt-br",
        ownerAffiliations: ["OWNER", "COLLABORATOR", "ORGANIZATION_MEMBER"],
      }),
    );
  }

  if (url.pathname === "/local-api/streak") {
    res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8" });
    return res.end(
      renderStreakCard(FIXTURE_STREAK, {
        theme,
        locale: "pt-br",
        todayISO: "2026-12-07",
      }),
    );
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}`);
});
