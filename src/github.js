// @ts-check

const GITHUB_GRAPHQL_URL = "https://api.github.com/graphql";
const DEFAULT_TIMEOUT_MS = 8000;

/**
 * Typed domain error for safe SVG error card rendering.
 */
export class AppError extends Error {
  /**
   * @param {"BAD_REQUEST" | "NOT_FOUND" | "RATE_LIMIT" | "CONFIG_ERROR" | "UPSTREAM_ERROR"} code Error category.
   * @param {string} message Safe user-facing message (pt-br).
   * @param {string=} hint Safe guidance message (pt-br).
   * @param {{ messageEn?: string, hintEn?: string }=} i18n Optional English variants.
   */
  constructor(code, message, hint, i18n = {}) {
    super(message);
    this.code = code;
    this.hint = hint;
    this.messageEn = i18n.messageEn;
    this.hintEn = i18n.hintEn;
  }
}

/**
 * Collects configured GitHub Personal Access Tokens from environment variables.
 *
 * @param {Record<string, string | undefined>=} env Environment variables.
 * @returns {string[]} Ordered list of non-empty tokens.
 */
export function getTokens(env = process.env) {
  const patEntries = Object.keys(env)
    .filter((key) => /^PAT_\d+$/.test(key) && env[key])
    .sort((a, b) => Number(a.slice(4)) - Number(b.slice(4)))
    .map((key) => String(env[key]).trim())
    .filter(Boolean);

  if (patEntries.length > 0) {
    return patEntries;
  }

  if (env.GITHUB_TOKEN && env.GITHUB_TOKEN.trim()) {
    return [env.GITHUB_TOKEN.trim()];
  }

  return [];
}

/**
 * Executes a GitHub GraphQL query with timeout and multi-token rotation.
 *
 * @param {string} query GraphQL query string.
 * @param {Record<string, unknown>} variables GraphQL variables.
 * @param {{ fetchImpl?: typeof fetch, env?: Record<string, string | undefined>, timeoutMs?: number }=} deps Runtime dependencies.
 * @returns {Promise<any>} GraphQL `data` payload.
 */
export async function graphqlRequest(
  query,
  variables,
  { fetchImpl = fetch, env = process.env, timeoutMs = DEFAULT_TIMEOUT_MS } = {},
) {
  const tokens = getTokens(env);
  if (tokens.length === 0) {
    console.error("GitHub API token is not configured in environment.");
    throw new AppError(
      "CONFIG_ERROR",
      "Serviço de telemetria não configurado.",
      "Serviço temporariamente indisponível.",
      {
        messageEn: "Telemetry service is not configured.",
        hintEn: "Service temporarily unavailable.",
      },
    );
  }

  let sawRateLimit = false;
  const deadline = Date.now() + timeoutMs;

  for (let i = 0; i < tokens.length; i += 1) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      throw new AppError(
        "UPSTREAM_ERROR",
        "Tempo limite excedido ao consultar o GitHub.",
        undefined,
        { messageEn: "Timed out while querying GitHub." },
      );
    }

    const token = tokens[i];
    let response;

    try {
      response = await fetchImpl(GITHUB_GRAPHQL_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `bearer ${token}`,
          "User-Agent": "willian-readme-cards/1.0",
        },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(Math.max(100, remainingMs)),
      });
    } catch {
      throw new AppError(
        "UPSTREAM_ERROR",
        "Falha ao consultar a API do GitHub.",
        "Tente novamente em alguns instantes.",
        {
          messageEn: "Failed to query the GitHub API.",
          hintEn: "Please try again in a few moments.",
        },
      );
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new AppError(
        "UPSTREAM_ERROR",
        "Resposta inválida recebida da API do GitHub.",
        undefined,
        { messageEn: "Invalid response received from the GitHub API." },
      );
    }

    const msg = String(payload?.message || "");
    const firstError = payload?.errors?.[0];
    const errMsg = String(firstError?.message || msg);
    const isRateLimited =
      response.status === 429 ||
      firstError?.type === "RATE_LIMITED" ||
      /rate limit/i.test(errMsg);
    const isBadCreds =
      response.status === 401 ||
      /bad credentials|account was suspended/i.test(errMsg);

    if (isRateLimited || isBadCreds) {
      if (isRateLimited) {
        sawRateLimit = true;
      }
      if (i < tokens.length - 1) {
        continue;
      }
      throw new AppError(
        sawRateLimit ? "RATE_LIMIT" : "CONFIG_ERROR",
        sawRateLimit
          ? "Limite de requisições da API do GitHub atingido."
          : "Credencial da API do GitHub inválida ou expirada.",
        undefined,
        {
          messageEn: sawRateLimit
            ? "GitHub API rate limit exceeded."
            : "GitHub API credential is invalid or expired.",
        },
      );
    }

    if (firstError?.type === "NOT_FOUND") {
      throw new AppError(
        "NOT_FOUND",
        "Recurso não encontrado no GitHub.",
        "Verifique se o usuário ou repositório é público e está correto.",
        {
          messageEn: "Resource not found on GitHub.",
          hintEn: "Verify that the user or repository is public and spelled correctly.",
        },
      );
    }

    if (payload?.errors?.length || !response.ok || !payload?.data) {
      throw new AppError(
        "UPSTREAM_ERROR",
        "Não foi possível obter os dados do GitHub no momento.",
        undefined,
        { messageEn: "Unable to retrieve GitHub data right now." },
      );
    }

    return payload.data;
  }

  throw new AppError(
    sawRateLimit ? "RATE_LIMIT" : "UPSTREAM_ERROR",
    "Não foi possível concluir a consulta ao GitHub.",
    undefined,
    { messageEn: "Could not complete the GitHub query." },
  );
}

const REPO_QUERY = `
  query repoInfo($owner: String!, $name: String!) {
    repository(owner: $owner, name: $name) {
      name
      nameWithOwner
      description
      isArchived
      isPrivate
      stargazerCount
      forkCount
      primaryLanguage {
        name
        color
      }
      licenseInfo {
        spdxId
      }
      repositoryTopics(first: 6) {
        nodes {
          topic {
            name
          }
        }
      }
    }
  }
`;

/**
 * Fetches metadata and topics for a public GitHub repository.
 *
 * @param {string} owner Repository owner or organization.
 * @param {string} name Repository name.
 * @param {{ fetchImpl?: typeof fetch, env?: Record<string, string | undefined> }=} deps Runtime dependencies.
 * @returns {Promise<{
 *   name: string,
 *   owner: string,
 *   nameWithOwner: string,
 *   description: string | null,
 *   isArchived: boolean,
 *   stargazerCount: number,
 *   forkCount: number,
 *   primaryLanguage: { name: string, color: string } | null,
 *   licenseSpdxId: string | null,
 *   topics: string[]
 * }>} Repository metadata.
 */
export async function fetchRepo(owner, name, deps = {}) {
  const data = await graphqlRequest(REPO_QUERY, { owner, name }, deps);
  const repo = data?.repository;
  if (!repo || repo.isPrivate) {
    throw new AppError(
      "NOT_FOUND",
      "Repositório público não encontrado.",
      "Verifique o proprietário e o nome do repositório.",
      {
        messageEn: "Public repository not found.",
        hintEn: "Check the repository owner and name.",
      },
    );
  }

  const topics = (repo.repositoryTopics?.nodes || [])
    .map((node) => node?.topic?.name)
    .filter((t) => typeof t === "string" && t.length > 0);

  return {
    name: repo.name,
    owner: repo.nameWithOwner.split("/")[0] || owner,
    nameWithOwner: repo.nameWithOwner,
    description: repo.description || null,
    isArchived: Boolean(repo.isArchived),
    stargazerCount: Number(repo.stargazerCount) || 0,
    forkCount: Number(repo.forkCount) || 0,
    primaryLanguage: repo.primaryLanguage || null,
    licenseSpdxId: repo.licenseInfo?.spdxId || null,
    topics,
  };
}

const TOP_LANGS_QUERY = `
  query topLanguages($login: String!, $ownerAffiliations: [RepositoryAffiliation!]!) {
    user(login: $login) {
      repositories(ownerAffiliations: $ownerAffiliations, isFork: false, privacy: PUBLIC, first: 100) {
        nodes {
          name
          nameWithOwner
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

/**
 * Fetches and aggregates top programming languages for a GitHub user.
 *
 * @param {string} username GitHub username.
 * @param {{
 *   ownerAffiliations?: string[],
 *   excludeRepo?: string[],
 *   hide?: string[],
 *   langsCount?: number,
 *   sizeWeight?: number,
 *   countWeight?: number
 * }=} options Aggregation options.
 * @param {{ fetchImpl?: typeof fetch, env?: Record<string, string | undefined> }=} deps Runtime dependencies.
 * @returns {Promise<{ name: string, color: string | null, percent: number }[]>} Ranked languages.
 */
export async function fetchTopLanguages(username, options = {}, deps = {}) {
  const {
    ownerAffiliations = ["OWNER", "COLLABORATOR", "ORGANIZATION_MEMBER"],
    excludeRepo = [],
    hide = [],
    langsCount = 6,
    sizeWeight = 0.5,
    countWeight = 0.5,
  } = options;

  const envExclude = (deps.env || process.env).EXCLUDE_REPO
    ? String((deps.env || process.env).EXCLUDE_REPO)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const excludedSet = new Set(
    [...excludeRepo, ...envExclude].map((r) => r.toLowerCase()),
  );
  const hiddenSet = new Set(hide.map((l) => l.toLowerCase()));

  const data = await graphqlRequest(
    TOP_LANGS_QUERY,
    { login: username, ownerAffiliations },
    deps,
  );

  const nodes = data?.user?.repositories?.nodes;
  if (!Array.isArray(nodes)) {
    throw new AppError("NOT_FOUND", "Usuário não encontrado no GitHub.", undefined, {
      messageEn: "User not found on GitHub.",
    });
  }

  /** @type {Map<string, { name: string, color: string | null, bytes: number, repoCount: number }>} */
  const totals = new Map();

  for (const repo of nodes) {
    if (!repo) {
      continue;
    }
    const repoNameLow = String(repo.name || "").toLowerCase();
    const fullNameLow = String(repo.nameWithOwner || "").toLowerCase();
    if (excludedSet.has(repoNameLow) || excludedSet.has(fullNameLow)) {
      continue;
    }

    const edges = repo.languages?.edges || [];
    for (const edge of edges) {
      const langName = edge?.node?.name;
      const size = Number(edge?.size) || 0;
      if (!langName || size <= 0 || hiddenSet.has(langName.toLowerCase())) {
        continue;
      }

      const prev = totals.get(langName);
      if (prev) {
        prev.bytes += size;
        prev.repoCount += 1;
      } else {
        totals.set(langName, {
          name: langName,
          color: edge.node.color || null,
          bytes: size,
          repoCount: 1,
        });
      }
    }
  }

  const scored = [...totals.values()]
    .map((entry) => ({
      name: entry.name,
      color: entry.color,
      score:
        Math.pow(entry.bytes, sizeWeight) *
        Math.pow(entry.repoCount, countWeight),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, langsCount);

  const totalScore = scored.reduce((sum, item) => sum + item.score, 0);
  if (totalScore <= 0) {
    return [];
  }

  return scored.map((item) => ({
    name: item.name,
    color: item.color,
    percent: (item.score / totalScore) * 100,
  }));
}

const STREAK_QUERY = `
  query contributionCalendar($login: String!) {
    user(login: $login) {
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
`;

/**
 * Fetches 12-month contribution calendar days for a GitHub user.
 *
 * @param {string} username GitHub username.
 * @param {{ fetchImpl?: typeof fetch, env?: Record<string, string | undefined> }=} deps Runtime dependencies.
 * @returns {Promise<{ totalContributions: number, days: { date: string, contributionCount: number }[] }>} Calendar data.
 */
export async function fetchContributionCalendar(username, deps = {}) {
  const data = await graphqlRequest(STREAK_QUERY, { login: username }, deps);
  const calendar = data?.user?.contributionsCollection?.contributionCalendar;
  if (!calendar) {
    throw new AppError("NOT_FOUND", "Usuário não encontrado no GitHub.", undefined, {
      messageEn: "User not found on GitHub.",
    });
  }

  const days = (calendar.weeks || []).flatMap(
    (week) => week?.contributionDays || [],
  );

  return {
    totalContributions: Number(calendar.totalContributions) || 0,
    days,
  };
}
