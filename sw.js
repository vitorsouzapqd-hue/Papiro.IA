"use strict";

// O build preenche RELEASE com um ID calculado a partir dos arquivos publicados.
// O pré-cache usa os mesmos hashes de JS e CSS dos HTMLs, inclusive no feed e no motor de proficiência.
const RELEASE = null;
const BASE = new URL("./", self.location.href);
const PREFIX = "papiro-ia-shell-v25-";
const HTML_TIMEOUT_MS = 3500;

async function networkFirstHtml(request, cache, cacheKey) {
  const controller = new AbortController();
  let timer;
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(Error("Tempo de navegação excedido"));
      }, HTML_TIMEOUT_MS);
    });
    const fresh = await Promise.race([
      fetch(request, { cache: "no-store", signal: controller.signal }),
      timeout
    ]);
    if (fresh.status === 200 && !fresh.redirected && fresh.headers.get("content-type")?.includes("text/html")) {
      await cache.put(cacheKey, fresh.clone()).catch(() => {});
    }
    if (fresh.status < 500) return fresh;
    return await cache.match(cacheKey) || fresh;
  } catch (_) {
    return await cache.match(cacheKey) || new Response("Sem conexão. Tente novamente quando a rede voltar.", { status: 503 });
  } finally {
    clearTimeout(timer);
  }
}

if (RELEASE) {
  const cacheName = PREFIX + RELEASE.id;
  const pages = new Set(RELEASE.pages);
  const media = new Set(RELEASE.media);
  const revisionedPaths = new Set(RELEASE.precache.filter(key => key.includes("?v=")).map(key => key.split("?")[0]));

  async function verifiedResponse(key, expected) {
    const response = await fetch(new Request(new URL(key, BASE), { cache: "no-store" }));
    if (!response.ok) throw Error("Arquivo indisponível: " + key);
    const bytes = await response.clone().arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    if (!hash.startsWith(expected)) throw Error("Arquivo de outra publicação: " + key);
    return response;
  }

  self.addEventListener("install", event => {
    event.waitUntil((async () => {
      const cache = await caches.open(cacheName);
      try {
        for (let i = 0; i < RELEASE.precache.length; i += 2) {
          const results = await Promise.allSettled(RELEASE.precache.slice(i, i + 2).map(async key => {
            await cache.put(new URL(key, BASE), await verifiedResponse(key, RELEASE.checksums[key]));
          }));
          const failed = results.find(result => result.status === "rejected");
          if (failed) throw failed.reason;
          if (i + 2 < RELEASE.precache.length) {
            await new Promise(resolve => setTimeout(resolve, 80));
          }
        }
      } catch (error) {
        await caches.delete(cacheName);
        throw error;
      }
      await self.skipWaiting();
    })());
  });

  self.addEventListener("message", event => {
    if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
    if (event.data?.type === "GET_VERSION") event.ports[0]?.postMessage(RELEASE.id);
  });

  self.addEventListener("activate", event => {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter(key => key.startsWith("papiro-ia-shell-") && key !== cacheName)
        .map(key => caches.delete(key)));
      await self.clients.claim();
    })());
  });

  self.addEventListener("fetch", event => {
    const request = event.request;
    if (request.method !== "GET") return;
    const url = new URL(request.url);
    if (url.origin !== BASE.origin || !url.pathname.startsWith(BASE.pathname)) return;
    const path = url.pathname.slice(BASE.pathname.length);
    const html = request.mode === "navigate" || request.headers.get("accept")?.includes("text/html");
    const page = path === "reels" || path === "studio" ? path + ".html" : path || "index.html";
    if (html && pages.has(page)) {
      event.respondWith((async () => {
        const cache = await caches.open(cacheName);
        const target = new URL(page, BASE);
        if (path === "reels" && request.mode === "navigate") {
          target.search = url.search;
          return Response.redirect(target, 308);
        }
        return networkFirstHtml(request, cache, target);
      })());
      return;
    }
    if (path === "sw.js" || path.endsWith(".webmanifest") || pages.has(page)) return;
    const key = path + url.search;
    const revision = url.searchParams.get("v") || "";
    const expected = RELEASE.checksums[key] ||
      (revisionedPaths.has(path) && /^[a-f0-9]{16}$/.test(revision) ? revision : "");
    const isMedia = media.has(path);
    if (!expected && !isMedia) return;
    const cacheKey = new URL(isMedia ? path : key, BASE);
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      const saved = await cache.match(cacheKey);
      if (saved) return saved;
      const fresh = expected ? await verifiedResponse(key, expected) : await fetch(request);
      if (fresh.ok && (expected || fresh.headers.get("content-type")?.startsWith("image/"))) {
        await cache.put(cacheKey, fresh.clone()).catch(() => {});
      }
      return fresh;
    })());
  });
}
