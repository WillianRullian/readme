// @ts-check

import { renderTopLangsCard } from "../src/cards/top-langs.js";
import { AppError, fetchTopLanguages } from "../src/github.js";
import {
  isUsernameAllowed,
  isValidUsername,
  parseCommonParams,
  parseCsv,
  parseNumber,
  sendErrorSvg,
  sendSvg,
} from "../src/http.js";

const VALID_AFFILIATIONS = new Set([
  "OWNER",
  "COLLABORATOR",
  "ORGANIZATION_MEMBER",
]);

/**
 * Creates the `/api/top-langs` serverless handler with injectable dependencies.
 *
 * @param {{ fetchImpl?: typeof fetch, env?: Record<string, string | undefined> }=} deps Runtime dependencies.
 * @returns {(req: { query?: Record<string, unknown> }, res: any) => Promise<any>} Handler function.
 */
export function createTopLangsHandler(deps = {}) {
  return async (req, res) => {
    const query = req?.query || {};
    const common = parseCommonParams(query);

    try {
      const username =
        typeof query.username === "string" ? query.username.trim() : "";
      if (!isValidUsername(username)) {
        throw new AppError(
          "BAD_REQUEST",
          "Parâmetro username válido é obrigatório.",
          "Informe ?username=usuario na URL.",
          {
            messageEn: "A valid username parameter is required.",
            hintEn: "Pass ?username=user in the URL.",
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

      let ownerAffiliations = [
        "OWNER",
        "COLLABORATOR",
        "ORGANIZATION_MEMBER",
      ];
      if (query.owner_affiliations !== undefined) {
        if (typeof query.owner_affiliations !== "string") {
          throw new AppError(
            "BAD_REQUEST",
            "Valor inválido para owner_affiliations.",
            "Use OWNER, COLLABORATOR e/ou ORGANIZATION_MEMBER separados por vírgula.",
          );
        }
        const parsed = [
          ...new Set(
            parseCsv(query.owner_affiliations).map((a) => a.toUpperCase()),
          ),
        ];
        if (
          parsed.length === 0 ||
          parsed.some((a) => !VALID_AFFILIATIONS.has(a))
        ) {
          throw new AppError(
            "BAD_REQUEST",
            "Valor inválido para owner_affiliations.",
            "Use OWNER, COLLABORATOR e/ou ORGANIZATION_MEMBER separados por vírgula.",
          );
        }
        ownerAffiliations = parsed;
      }

      const excludeRepo = parseCsv(query.exclude_repo);
      const hide = parseCsv(query.hide);
      const langsCount = Math.round(parseNumber(query.langs_count, 6, 1, 9));
      const sizeWeight = parseNumber(query.size_weight, 0.5, 0, 1);
      const countWeight = parseNumber(query.count_weight, 0.5, 0, 1);

      const langs = await fetchTopLanguages(
        username,
        {
          ownerAffiliations,
          excludeRepo,
          hide,
          langsCount,
          sizeWeight,
          countWeight,
        },
        deps,
      );

      const svg = renderTopLangsCard(langs, {
        theme: common.themeName,
        locale: common.locale,
        width: common.width,
        customTitle: common.customTitle,
        hideBorder: common.hideBorder,
        ownerAffiliations,
      });

      return sendSvg(res, svg, { cacheSeconds: 14400 });
    } catch (err) {
      return sendErrorSvg(res, err, common);
    }
  };
}

export default createTopLangsHandler();
