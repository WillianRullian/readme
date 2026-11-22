// @ts-check

import { renderTopLanguages } from "../src/cards/top-languages.js";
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
  parseArray,
  parseBoolean,
  parseBorderRadius,
  sanitizeErrorRenderOptions,
} from "../src/common/ops.js";
import { renderError } from "../src/common/render.js";
import { fetchTopLanguages } from "../src/fetchers/top-languages.js";
import { isLocaleAvailable } from "../src/translations.js";
import { themes } from "../themes/index.js";

const VALID_OWNER_AFFILIATIONS = [
  "OWNER",
  "COLLABORATOR",
  "ORGANIZATION_MEMBER",
];

// @ts-ignore
export default async (req, res) => {
  const {
    username,
    hide,
    hide_title,
    hide_border,
    card_width,
    title_color,
    text_color,
    bg_color,
    theme,
    cache_seconds,
    layout,
    langs_count,
    exclude_repo,
    size_weight,
    count_weight,
    custom_title,
    locale,
    border_radius,
    border_color,
    disable_animations,
    hide_progress,
    stats_format,
    owner_affiliations,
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

  if (
    layout !== undefined &&
    (typeof layout !== "string" ||
      !["compact", "normal", "donut", "donut-vertical", "pie"].includes(layout))
  ) {
    return res.send(
      renderError({
        message: "Something went wrong",
        secondaryMessage: "Incorrect layout input",
        renderOptions: safeErrorOptions,
      }),
    );
  }

  if (
    stats_format !== undefined &&
    (typeof stats_format !== "string" ||
      !["bytes", "percentages"].includes(stats_format))
  ) {
    return res.send(
      renderError({
        message: "Something went wrong",
        secondaryMessage: "Incorrect stats_format input",
        renderOptions: safeErrorOptions,
      }),
    );
  }

  let parsedOwnerAffiliations;
  if (owner_affiliations !== undefined) {
    if (typeof owner_affiliations === "string") {
      parsedOwnerAffiliations = [
        ...new Set(
          parseArray(owner_affiliations)
            .map((affiliation) => affiliation.trim().toUpperCase())
            .filter(Boolean),
        ),
      ];
    }

    if (
      !parsedOwnerAffiliations ||
      parsedOwnerAffiliations.length === 0 ||
      parsedOwnerAffiliations.some(
        (affiliation) => !VALID_OWNER_AFFILIATIONS.includes(affiliation),
      )
    ) {
      return res.send(
        renderError({
          message: "Something went wrong",
          secondaryMessage: "Incorrect owner_affiliations input",
          renderOptions: safeErrorOptions,
        }),
      );
    }
  }

  try {
    const topLangs = await fetchTopLanguages(
      username,
      parseArray(exclude_repo),
      size_weight,
      count_weight,
      parsedOwnerAffiliations,
    );
    const cacheSeconds = resolveCacheSeconds({
      requested: parseInt(cache_seconds, 10),
      def: CACHE_TTL.TOP_LANGS_CARD.DEFAULT,
      min: CACHE_TTL.TOP_LANGS_CARD.MIN,
      max: CACHE_TTL.TOP_LANGS_CARD.MAX,
    });

    setCacheHeaders(res, cacheSeconds);

    return res.send(
      renderTopLanguages(topLangs, {
        custom_title,
        hide_title: parseBoolean(hide_title),
        hide_border: parseBoolean(hide_border),
        card_width: parseInt(card_width, 10),
        hide: parseArray(hide),
        title_color,
        text_color,
        bg_color,
        theme,
        layout,
        langs_count,
        border_radius: parseBorderRadius(border_radius),
        border_color,
        locale: typeof locale === "string" ? locale.toLowerCase() : null,
        disable_animations: parseBoolean(disable_animations),
        hide_progress: parseBoolean(hide_progress),
        stats_format,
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
