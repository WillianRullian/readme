// @ts-check

import { renderStreakCard } from "../src/cards/streak.js";
import { guardAccess } from "../src/common/access.js";
import {
  CACHE_TTL,
  resolveCacheSeconds,
  setCacheHeaders,
  setErrorCacheHeaders,
} from "../src/common/cache.js";
import {
  MissingParamError,
  retrieveSecondaryMessage,
} from "../src/common/error.js";
import {
  parseBoolean,
  parseBorderRadius,
  sanitizeErrorRenderOptions,
} from "../src/common/ops.js";
import { renderError } from "../src/common/render.js";
import { fetchStreak } from "../src/fetchers/streak.js";
import { isLocaleAvailable } from "../src/translations.js";
import { themes } from "../themes/index.js";

// @ts-ignore
export default async (req, res) => {
  const {
    username,
    hide_title,
    hide_border,
    card_width,
    title_color,
    ring_color,
    icon_color,
    text_color,
    bg_color,
    theme,
    cache_seconds,
    custom_title,
    locale,
    border_radius,
    border_color,
    disable_animations,
  } = req.query;
  res.setHeader("Content-Type", "image/svg+xml");
  const safeErrorOptions = sanitizeErrorRenderOptions(
    {
      title_color,
      text_color,
      bg_color,
      border_color,
      theme,
    },
    themes,
  );

  const access = guardAccess({
    res,
    id: username,
    type: "username",
    colors: safeErrorOptions,
  });
  if (!access.isPassed) {
    return access.result;
  }

  if (
    locale !== undefined &&
    (typeof locale !== "string" || !isLocaleAvailable(locale))
  ) {
    return res.send(
      renderError({
        message: "Something went wrong",
        secondaryMessage: "Locale not found",
        renderOptions: safeErrorOptions,
      }),
    );
  }

  try {
    const streakStats = await fetchStreak(username);
    const cacheSeconds = resolveCacheSeconds({
      requested: parseInt(cache_seconds, 10),
      def: CACHE_TTL.STREAK_CARD.DEFAULT,
      min: CACHE_TTL.STREAK_CARD.MIN,
      max: CACHE_TTL.STREAK_CARD.MAX,
    });

    setCacheHeaders(res, cacheSeconds);

    return res.send(
      renderStreakCard(streakStats, {
        hide_title: parseBoolean(hide_title),
        hide_border: parseBoolean(hide_border),
        card_width: parseInt(card_width, 10),
        title_color,
        ring_color,
        icon_color,
        text_color,
        bg_color,
        theme,
        custom_title,
        border_radius: parseBorderRadius(border_radius),
        border_color,
        locale: typeof locale === "string" ? locale.toLowerCase() : null,
        disable_animations: parseBoolean(disable_animations),
      }),
    );
  } catch (err) {
    setErrorCacheHeaders(res);
    if (err instanceof Error) {
      return res.send(
        renderError({
          message: err.message,
          secondaryMessage: retrieveSecondaryMessage(err),
          renderOptions: {
            ...safeErrorOptions,
            show_repo_link: !(err instanceof MissingParamError),
          },
        }),
      );
    }
    return res.send(
      renderError({
        message: "An unknown error occurred",
        renderOptions: safeErrorOptions,
      }),
    );
  }
};
