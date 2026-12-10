"use strict";

// Troque a versão sempre que publicar mudanças nos arquivos do aplicativo.
const CACHE = "papiro-ia-shell-v150";
const BASE = new URL("./", self.location.href);
const FILES = [
  "index.html", "bateria.html", "mapa.html", "caderno-erros.html", "simulado.html",
  "painel.html", "guia.html", "reels.html", "manifest.webmanifest", "favicon.ico",
  "loja.html", "ligas.html", "progresso.html", "studio.html", "papiragram.webmanifest",
  "core/pwa.js", "core/library.js", "core/catalog.js", "core/estudos-runtime.js",
  "core/sync-config.js", "core/sync.js", "core/motion.js", "core/mobile-nav.js",
  "core/papiragram-feed-engine.js", "core/papiragram-celebrations.js", "core/papiragram-feed.js", "core/bateria-engine.js", "core/mapa-engine.js",
  "core/papiragram-core.js", "core/papiragram-ui-kit.js", "core/papiragram-auth.js", "core/papiragram-carousel.js",
  "core/papiragram-onboarding.js", "core/papiragram-share.js", "core/papiragram-cards.js", "core/papiragram-acervo.js",
  "core/papiragram-offline-queue.js", "core/papiragram-story-templates.js",
  "core/papiragram-studio.js", "styles/papiragram.css", "styles/papiragram-studio.css",
  "core/papiragram-api.js", "core/papiragram-reports.js", "core/papiragram-sync.js", "core/papiragram-contracts.js",
  "core/papiragram-study.js", "core/papiragram-official.js", "core/papiragram-shell.js",
  "design-system/papiragram-onboarding.css",
  "core/papiragram-achievements.js", "core/papiragram-test-bank.js", "core/papiragram-onboarding-test.js",
  "core/papiragram-ui.js", "core/papiragram-checkout-config.js", "core/papiragram-checkout.js",
  "core/papiragram-paywall.js", "core/papiragram-economy.js", "core/papiragram-leagues.js",
  "design-system/papiragram-community.css",
  "core/papiragram-analytics.js", "core/papiragram-charts.js", "core/papiragram-progress.js", "styles/papiragram-analytics.css",
  "core/papiragram-notebook.js", "core/papiragram-exam-engine.js", "core/papiragram-exam.js",
  "design-system/tokens.css", "design-system/componentes.css",
  "design-system/icons/lucide.min.js", "design-system/motion/motion.min.js",
  "design-system/vendor/tailwindcss.min.js",
  "design-system/fonts/inter-latin-wght-normal.woff2",
  "design-system/fonts/grand-hotel-latin.woff2",
  "assets/brand/apple-touch-icon.png", "assets/brand/favicon-32.png",
  "assets/brand/papiro-icon-64.png", "assets/brand/papiro-icon-192.png",
  "assets/brand/papiro-icon-512.png",
  "icons/icon-180.png", "icons/icon-192.png", "icons/icon-256.png", "icons/icon-512.png", "icons/og-share-256.png",
  "assets/reels/academia-treino.jpg",
  "assets/reels/mesa-papiro.jpg", "assets/reels/pf-formatura.jpg", "assets/reels/prf-formatura.jpg"
];
const URLS = new Set(FILES.map(function (path) { return new URL(path, BASE).href; }));
const AVATAR_DIR = new URL("assets/avatars/", BASE);
const AVATARS = [
  "lingua-portuguesa", "direito-constitucional", "direito-administrativo",
  "direito-penal", "processo-penal", "raciocinio-logico", "informatica",
  "direitos-humanos", "direitos-pcd", "direito-do-trabalho", "processo-do-trabalho",
  "administracao", "orcamento-publico", "direito-civil", "processo-civil",
  "direito-tributario", "direito-previdenciario", "direito-ambiental",
  "legislacao-trt8", "legislacao-trt4", "redacao"
];

const NETWORK_FIRST_PATHS = [
  "reels.html", "progresso.html", "loja.html", "ligas.html", "studio.html",
  "styles/papiragram.css", "styles/papiragram-studio.css", "styles/papiragram-analytics.css"
];
function isNetworkFirst(pathname) {
  if (NETWORK_FIRST_PATHS.some(function (p) { return pathname.endsWith("/" + p); })) return true;
  if (/\/design-system\/papiragram-[^/]+\.css$/.test(pathname)) return true;
  return /\/core\/papiragram-[^/]+\.js$/.test(pathname);
}

self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(async function (cache) {
    await cache.addAll(Array.from(URLS, function (url) { return new Request(url, { cache: "reload" }); }));
    await Promise.allSettled(AVATARS.map(function (slug) {
      return cache.add(new Request(new URL(slug + ".png", AVATAR_DIR), { cache: "reload" }));
    }));
  }).then(function () {
    return self.skipWaiting();
  }).catch(async function (error) {
    await caches.delete(CACHE);
    throw error;
  }));
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) {
      return key.startsWith("papiro-ia-shell-") && key !== CACHE;
    }).map(function (key) { return caches.delete(key); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;
  var url = new URL(request.url);
  if (url.origin !== BASE.origin || !url.pathname.startsWith(BASE.pathname)) return;
  var asset = new URL(url.pathname, url.origin);
  if (asset.href === BASE.href) asset = new URL("index.html", BASE);
  var isAvatar = asset.pathname.startsWith(AVATAR_DIR.pathname)
    && /^[a-z0-9-]+\.(png|webp)$/.test(asset.pathname.slice(AVATAR_DIR.pathname.length));
  if (!URLS.has(asset.href) && !isAvatar) return;

  if (isNetworkFirst(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(async function (cache) {
      var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 3000) : null;
      try {
        var fresh = await fetch(request, controller ? { signal: controller.signal } : undefined);
        if (timer) clearTimeout(timer);
        if (fresh && fresh.ok) cache.put(asset.href, fresh.clone());
        return fresh;
      } catch (_) {
        if (timer) clearTimeout(timer);
        var saved = await cache.match(asset.href);
        if (saved) return saved;
        throw _;
      }
    }));
    return;
  }

  event.respondWith(caches.open(CACHE).then(async function (cache) {
    var saved = await cache.match(asset.href);
    if (saved || !isAvatar) return saved || fetch(request);
    var fresh = await fetch(request);
    if (fresh.ok && fresh.headers.get("content-type")?.startsWith("image/")) {
      await cache.put(asset.href, fresh.clone()).catch(function () {});
    }
    return fresh;
  }));
});
