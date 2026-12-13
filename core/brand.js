(function (root) {
  "use strict";

  const BRAND_NAME = "Papiragram";
  const BRAND_SLOGAN = "Dopamina que aprova.";
  const BRAND_SIGNATURE = `${BRAND_NAME} · ${BRAND_SLOGAN}`;
  const BRAND_SHARE_SIGNATURE = `${BRAND_NAME.toUpperCase()} • ${BRAND_SLOGAN}`;
  const BRAND_TITLE = `${BRAND_NAME} — ${BRAND_SLOGAN}`;
  const BRAND_DESCRIPTION = `${BRAND_SLOGAN} Troque o Reels da fila ou do almoço por questões rápidas de concurso em um feed.`;
  const brand = Object.freeze({
    BRAND_NAME, BRAND_SLOGAN, BRAND_SIGNATURE, BRAND_SHARE_SIGNATURE, BRAND_TITLE, BRAND_DESCRIPTION
  });

  if (typeof module === "object" && module.exports) module.exports = brand;
  else root.Papiragram = Object.assign(root.Papiragram || {}, { brand });
})(typeof window !== "undefined" ? window : globalThis);
