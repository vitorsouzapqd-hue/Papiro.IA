(function (root) {
  "use strict";

  const pg = root.Papiragram;
  function record(name, props = {}) {
    const user = root.mhSync?.getSessionUserId?.();
    const key = name === "paywall_viewed" ? props.view : pg.generateClientEventId?.();
    if (!user || !key) return Promise.resolve(false);
    return root.mhPapiragramApi.recordFunnel(name, key, props, user).catch(() => false);
  }

  root.addEventListener("papiragram:pwa-installed", () => record("pwa_installed"));
  pg.funnel = Object.freeze({ record });
})(window);
