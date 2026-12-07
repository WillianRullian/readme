// @ts-check

import { renderPinCard } from "../src/cards/pin.js";
import { AppError, fetchRepo } from "../src/github.js";
import {
  isUsernameAllowed,
  isValidRepoName,
  isValidUsername,
  parseBoolean,
  parseCommonParams,
  parseNumber,
  sendErrorSvg,
  sendSvg,
} from "../src/http.js";

/**
 * Creates the `/api/pin` serverless handler with injectable dependencies.
 *
 * @param {{ fetchImpl?: typeof fetch, env?: Record<string, string | undefined> }=} deps Runtime dependencies.
 * @returns {(req: { query?: Record<string, unknown> }, res: any) => Promise<any>} Handler function.
 */
export function createPinHandler(deps = {}) {
  return async (req, res) => {
    const query = req?.query || {};
    const common = parseCommonParams(query);

    try {
      const username =
        typeof query.username === "string" ? query.username.trim() : "";
      const repo = typeof query.repo === "string" ? query.repo.trim() : "";

      if (!isValidUsername(username) || !isValidRepoName(repo)) {
        throw new AppError(
          "BAD_REQUEST",
          "Parâmetros username e repo válidos são obrigatórios.",
          "Informe ?username=usuario&repo=repositorio na URL.",
          {
            messageEn: "Valid username and repo parameters are required.",
            hintEn: "Pass ?username=user&repo=repository in the URL.",
          },
        );
      }

      if (!isUsernameAllowed(username, deps.env || process.env)) {
        throw new AppError(
          "BAD_REQUEST",
          "Usuário não autorizado nesta instância.",
          undefined,
          { messageEn: "User not authorized on this instance." },
        );
      }

      const repoData = await fetchRepo(username, repo, deps);
      const svg = renderPinCard(repoData, {
        theme: common.themeName,
        locale: common.locale,
        width: common.width,
        customTitle: common.customTitle,
        hideBorder: common.hideBorder,
        showOwner: parseBoolean(query.show_owner, true),
        showTopics: parseBoolean(query.show_topics, true),
        maxTopics: Math.round(parseNumber(query.max_topics, 5, 0, 6)),
        showZeroStats: parseBoolean(query.show_zero_stats, false),
      });

      return sendSvg(res, svg, { cacheSeconds: 14400 });
    } catch (err) {
      return sendErrorSvg(res, err, common);
    }
  };
}

export default createPinHandler();
