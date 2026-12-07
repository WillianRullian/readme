// @ts-check

import { renderStreakCard } from "../src/cards/streak.js";
import { AppError, fetchContributionCalendar } from "../src/github.js";
import {
  isUsernameAllowed,
  isValidUsername,
  parseCommonParams,
  parseNumber,
  sendErrorSvg,
  sendSvg,
} from "../src/http.js";
import { calculateStreakMetrics, getTodayISO } from "../src/streak.js";

/**
 * Creates the `/api/streak` serverless handler with injectable dependencies.
 *
 * @param {{ fetchImpl?: typeof fetch, env?: Record<string, string | undefined>, nowMs?: number }=} deps Runtime dependencies.
 * @returns {(req: { query?: Record<string, unknown> }, res: any) => Promise<any>} Handler function.
 */
export function createStreakHandler(deps = {}) {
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

      const tzOffset = Math.round(parseNumber(query.tz_offset, 0, -720, 840));
      const todayISO = getTodayISO(deps.nowMs ?? Date.now(), tzOffset);
      const calendar = await fetchContributionCalendar(username, deps);
      const metrics = calculateStreakMetrics(
        calendar.days,
        todayISO,
        calendar.totalContributions,
      );

      const svg = renderStreakCard(metrics, {
        theme: common.themeName,
        locale: common.locale,
        width: common.width,
        customTitle: common.customTitle,
        hideBorder: common.hideBorder,
        todayISO,
      });

      return sendSvg(res, svg, { cacheSeconds: 14400 });
    } catch (err) {
      return sendErrorSvg(res, err, common);
    }
  };
}

export default createStreakHandler();
