import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createPinHandler } from "../api/pin.js";
import { createTopLangsHandler } from "../api/top-langs.js";
import { createStreakHandler } from "../api/streak.js";

const mockRes = () => {
  const headers = {};
  let body = "";
  const res = {
    statusCode: 0,
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    send(payload) {
      body = payload;
      return res;
    },
    end(payload) {
      body = payload;
      return res;
    },
    get headers() {
      return headers;
    },
    get body() {
      return body;
    },
  };
  return res;
};

const jsonResponse = (data, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  async json() {
    return data;
  },
});

describe("serverless API handlers", () => {
  it("/api/pin returns styled SVG with security headers and escaped custom_title", async () => {
    const handler = createPinHandler({
      env: { PAT_1: "tok" },
      fetchImpl: async () =>
        jsonResponse({
          data: {
            repository: {
              name: "nodulo",
              nameWithOwner: "nodulo-os/nodulo",
              description: "Plataforma de IA",
              isArchived: false,
              isPrivate: false,
              stargazerCount: 0,
              forkCount: 0,
              primaryLanguage: { name: "Go", color: "#00ADD8" },
              licenseInfo: { spdxId: "MIT" },
              repositoryTopics: {
                nodes: [{ topic: { name: "golang" } }],
              },
            },
          },
        }),
    });

    const res = mockRes();
    await handler(
      {
        query: {
          username: "nodulo-os",
          repo: "nodulo",
          custom_title: '<script>alert("x")</script>',
          theme: "light",
        },
      },
      res,
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["content-type"], "image/svg+xml; charset=utf-8");
    assert.ok(res.headers["content-security-policy"].includes("sandbox"));
    assert.ok(res.headers["cache-control"].includes("max-age=14400"));
    assert.ok(!res.body.includes("<script>"));
    assert.ok(res.body.includes("nodulo-os / "));
  });

  it("/api/pin renders error card on invalid repo or missing params", async () => {
    const handler = createPinHandler({ env: { PAT_1: "tok" } });
    const res = mockRes();
    await handler({ query: { username: "invalid user!" } }, res);

    assert.equal(res.statusCode, 200);
    assert.ok(res.headers["cache-control"].includes("no-store"));
    assert.ok(res.body.includes("BAD REQUEST"));
  });

  it("/api/top-langs aggregates across repositories accurately and filters exclude_repo + hide", async () => {
    let capturedVars;
    const handler = createTopLangsHandler({
      env: { PAT_1: "tok" },
      fetchImpl: async (_url, init) => {
        capturedVars = JSON.parse(init.body).variables;
        return jsonResponse({
          data: {
            user: {
              repositories: {
                nodes: [
                  {
                    name: "readme",
                    nameWithOwner: "WillianRullian/readme",
                    languages: {
                      edges: [
                        {
                          size: 9000,
                          node: { name: "JavaScript", color: "#f1e05a" },
                        },
                      ],
                    },
                  },
                  {
                    name: "nodulo",
                    nameWithOwner: "nodulo-os/nodulo",
                    languages: {
                      edges: [
                        { size: 600, node: { name: "Go", color: "#00ADD8" } },
                        {
                          size: 300,
                          node: { name: "TypeScript", color: "#3178c6" },
                        },
                      ],
                    },
                  },
                  {
                    name: "sol",
                    nameWithOwner: "WillianRullian/sol",
                    languages: {
                      edges: [
                        {
                          size: 100,
                          node: { name: "Python", color: "#3572A5" },
                        },
                        {
                          size: 500,
                          node: { name: "HTML", color: "#e34c26" },
                        },
                      ],
                    },
                  },
                ],
              },
            },
          },
        });
      },
    });

    const res = mockRes();
    await handler(
      {
        query: {
          username: "WillianRullian",
          exclude_repo: "readme",
          hide: "html",
          theme: "dark",
          locale: "pt-br",
        },
      },
      res,
    );

    assert.deepEqual(capturedVars.ownerAffiliations, [
      "OWNER",
      "COLLABORATOR",
      "ORGANIZATION_MEMBER",
    ]);
    assert.ok(!res.body.includes("JavaScript"));
    assert.ok(!res.body.includes("HTML"));
    assert.ok(res.body.includes("Go"));
    assert.ok(res.body.includes("TypeScript"));
    assert.ok(res.body.includes("Python"));
  });

  it("/api/top-langs returns BAD REQUEST on invalid owner_affiliations", async () => {
    const handler = createTopLangsHandler({ env: { PAT_1: "tok" } });
    const res = mockRes();
    await handler(
      { query: { username: "WillianRullian", owner_affiliations: "ADMIN" } },
      res,
    );

    assert.ok(res.body.includes("BAD REQUEST"));
  });

  it("/api/streak calculates metrics with tz_offset and rotates token on rate limit", async () => {
    let calls = 0;
    const handler = createStreakHandler({
      env: { PAT_1: "expired", PAT_2: "valid" },
      nowMs: Date.parse("2026-12-07T01:30:00Z"),
      fetchImpl: async (_url, init) => {
        calls += 1;
        if (init.headers.Authorization === "bearer expired") {
          return jsonResponse({
            errors: [{ type: "RATE_LIMITED", message: "API rate limit" }],
          });
        }
        return jsonResponse({
          data: {
            user: {
              contributionsCollection: {
                contributionCalendar: {
                  totalContributions: 50,
                  weeks: [
                    {
                      contributionDays: [
                        { date: "2026-12-05", contributionCount: 2 },
                        { date: "2026-12-06", contributionCount: 4 },
                      ],
                    },
                  ],
                },
              },
            },
          },
        });
      },
    });

    const res = mockRes();
    await handler(
      {
        query: {
          username: "WillianRullian",
          tz_offset: "-180",
          theme: "dark",
          locale: "pt-br",
        },
      },
      res,
    );

    assert.equal(calls, 2);
    assert.ok(res.body.includes("50"));
    assert.ok(res.body.includes(">2<"));
    assert.ok(res.body.includes("5 dez – 6 dez 2026"));
  });

  it("renders CONFIG ERROR without leaking env var names when no GitHub tokens exist", async () => {
    const handler = createStreakHandler({ env: {} });
    const res = mockRes();
    await handler({ query: { username: "WillianRullian", locale: "en" } }, res);

    assert.equal(res.statusCode, 200);
    assert.ok(res.body.includes("CONFIG ERROR"));
    assert.ok(!res.body.includes("PAT_1"));
    assert.ok(!res.body.includes("GITHUB_TOKEN"));
    assert.ok(res.body.includes("Telemetry service is not configured."));
  });

  it("rejects trailing hyphen in username and enforces WHITELIST", async () => {
    const handler = createPinHandler({
      env: { PAT_1: "tok", WHITELIST: "AllowedUser" },
    });
    const resTrail = mockRes();
    await handler({ query: { username: "user-", repo: "repo" } }, resTrail);
    assert.ok(resTrail.body.includes("BAD REQUEST"));

    const resDenied = mockRes();
    await handler(
      { query: { username: "otheruser", repo: "repo", locale: "en" } },
      resDenied,
    );
    assert.ok(resDenied.body.includes("User not authorized"));
  });

  it("returns NOT FOUND for private or missing repositories and never leaks raw system errors", async () => {
    const privateHandler = createPinHandler({
      env: { PAT_1: "tok" },
      fetchImpl: async () =>
        jsonResponse({
          data: {
            repository: {
              name: "secret",
              nameWithOwner: "WillianRullian/secret",
              isPrivate: true,
            },
          },
        }),
    });
    const resPriv = mockRes();
    await privateHandler(
      { query: { username: "WillianRullian", repo: "secret" } },
      resPriv,
    );
    assert.ok(resPriv.body.includes("NOT FOUND"));

    const crashHandler = createPinHandler({
      env: { PAT_1: "tok" },
      fetchImpl: async () => {
        const err = new Error("INTERNAL_SECRET_MESSAGE");
        // @ts-ignore
        err.code = "ERR_INTERNAL";
        throw err;
      },
    });
    const resCrash = mockRes();
    await crashHandler(
      { query: { username: "WillianRullian", repo: "x" } },
      resCrash,
    );
    assert.ok(!resCrash.body.includes("INTERNAL_SECRET_MESSAGE"));
  });

  it("queries only privacy: PUBLIC, honors EXCLUDE_REPO env, and rotates on 401", async () => {
    let capturedQuery = "";
    let calls = 0;
    const handler = createTopLangsHandler({
      env: { PAT_1: "bad_tok", PAT_2: "good_tok", EXCLUDE_REPO: "secret-repo" },
      fetchImpl: async (_url, init) => {
        calls += 1;
        const body = JSON.parse(init.body);
        capturedQuery = body.query;
        if (init.headers.Authorization === "bearer bad_tok") {
          return jsonResponse({ message: "Bad credentials" }, 401);
        }
        return jsonResponse({
          data: {
            user: {
              repositories: {
                nodes: [
                  {
                    name: "secret-repo",
                    nameWithOwner: "WillianRullian/secret-repo",
                    languages: {
                      edges: [
                        { size: 500, node: { name: "Ruby", color: "#701516" } },
                      ],
                    },
                  },
                  {
                    name: "nodulo",
                    nameWithOwner: "nodulo-os/nodulo",
                    languages: {
                      edges: [
                        { size: 500, node: { name: "Go", color: "#00ADD8" } },
                      ],
                    },
                  },
                ],
              },
            },
          },
        });
      },
    });

    const res = mockRes();
    await handler({ query: { username: "WillianRullian" } }, res);

    assert.equal(calls, 2);
    assert.ok(capturedQuery.includes("privacy: PUBLIC"));
    assert.ok(!res.body.includes("Ruby"));
    assert.ok(res.body.includes("Go"));
  });
});
