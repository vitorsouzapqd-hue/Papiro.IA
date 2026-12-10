"use strict";

// Troque a versão sempre que publicar mudanças nos arquivos do aplicativo.
const CACHE = "papiro-ia-shell-v42";
const BASE = new URL("./", self.location.href);
const FILES = [
  "index.html", "bateria.html", "mapa.html", "caderno-erros.html", "simulado.html",
  "painel.html", "guia.html", "reels.html", "manifest.webmanifest", "favicon.ico",
  "loja.html", "ligas.html", "progresso.html",
  "core/pwa.js", "core/library.js", "core/catalog.js", "core/estudos-runtime.js",
  "core/sync-config.js", "core/sync.js", "core/motion.js", "core/mobile-nav.js",
  "core/papiragram-feed.js", "core/bateria-engine.js", "core/mapa-engine.js",
  "core/papiragram-api.js", "core/papiragram-contracts.js",
  "core/papiragram-study.js", "core/papiragram-official.js", "design-system/papiragram-feed.css",
  "design-system/papiragram-onboarding.css",
  "core/papiragram-achievements.js", "core/papiragram-test-bank.js", "core/papiragram-onboarding-test.js",
  "core/papiragram-ui.js", "core/papiragram-checkout-config.js", "core/papiragram-checkout.js",
  "core/papiragram-paywall.js", "core/papiragram-economy.js", "core/papiragram-leagues.js",
  "design-system/papiragram-community.css",
  "core/papiragram-analytics.js", "core/papiragram-progress.js", "design-system/papiragram-progress.css",
  "design-system/tokens.css", "design-system/componentes.css",
  "design-system/icons/lucide.min.js", "design-system/motion/motion.min.js",
  "design-system/vendor/tailwindcss.min.js",
  "design-system/fonts/inter-latin-wght-normal.woff2",
  "design-system/fonts/grand-hotel-latin.woff2",
  "assets/brand/apple-touch-icon.png", "assets/brand/favicon-32.png",
  "assets/brand/papiro-icon-64.png", "assets/brand/papiro-icon-192.png",
  "assets/brand/papiro-icon-512.png", "assets/reels/academia-treino.jpg",
  "assets/reels/mesa-papiro.jpg", "assets/reels/pf-formatura.jpg", "assets/reels/prf-formatura.jpg"
];
const URLS = new Set(FILES.map(function (path) { return new URL(path, BASE).href; }));

self.addEventListener("install", function (event) {
  // Instala o conjunto inteiro ou mantém a versão anterior intacta.
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(Array.from(URLS, function (url) { return new Request(url, { cache: "reload" }); }));
  }).then(function () {
    return self.skipWaiting();
  }).catch(async function (error) {
    await caches.delete(CACHE);
    throw error;
  }));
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
  // Só arquivos públicos conhecidos. Login, APIs e dados privados passam direto pela rede.
  var asset = new URL(url.pathname, url.origin);
  if (asset.href === BASE.href) asset = new URL("index.html", BASE);
  if (!URLS.has(asset.href)) return;
  event.respondWith(caches.open(CACHE).then(async function (cache) {
    var saved = await cache.match(asset.href);
    return saved || fetch(request);
  }));
});
