const assert = require("node:assert/strict");
const fs = require("node:fs");
const { webcrypto } = require("node:crypto");
const { test } = require("node:test");
const vm = require("node:vm");
const { preparePublic } = require("../tools/build-public.cjs");
const { entries } = require("../core/papiragram-achievements-catalog.js");
const { BRAND_NAME, BRAND_TITLE, BRAND_DESCRIPTION, BRAND_SLOGAN, BRAND_SIGNATURE } = require("../core/brand.js");

const origin = "https://papiragram.example";
const { files, release } = preparePublic();

test("metadados estáticos e abertura usam a marca oficial", () => {
  for (const page of ["index.html", "reels.html"]) {
    const html = files.get(page).toString();
    assert.ok(html.includes(`<title>${BRAND_TITLE}</title>`), page);
    const twitterCard = page === "reels.html" ? "summary_large_image" : "summary";
    assert.ok(html.includes(`<meta name="twitter:card" content="${twitterCard}">`), page);
    assert.ok(html.includes(`<meta name="description" content="${BRAND_DESCRIPTION}">`), page);
    for (const prefix of ['property="og:', 'name="twitter:']) {
      assert.ok(html.includes(`<meta ${prefix}title" content="${BRAND_TITLE}">`), page);
      assert.ok(html.includes(`<meta ${prefix}description" content="${BRAND_DESCRIPTION}">`), page);
    }
  }
  for (const name of ["manifest.webmanifest", "papiragram.webmanifest"]) {
    assert.ok(JSON.parse(files.get(name)).description.includes(BRAND_SLOGAN), name);
  }
  const manifest = JSON.parse(files.get("papiragram.webmanifest"));
  assert.equal(manifest.name, BRAND_NAME);
  assert.equal(manifest.short_name, BRAND_NAME);
  assert.equal(manifest.description, BRAND_DESCRIPTION);
  const reels = files.get("reels.html").toString();
  assert.ok(reels.includes(`<meta property="og:image:alt" content="${BRAND_SIGNATURE}">`));
  const socialPath = "assets/brand/papiragram-social.png";
  const socialImage = files.get(socialPath);
  assert.ok(reels.includes(`<meta property="og:image" content="https://papiragram.vercel.app/${socialPath}">`));
  assert.deepEqual([socialImage.readUInt32BE(16), socialImage.readUInt32BE(20)], [1200, 630]);
  assert.ok(reels.includes(`<p class="pg-brand-slogan">${BRAND_SLOGAN}</p>`));
  assert.doesNotMatch(reels.match(/<header class="ig-topbar pg-official-header">[\s\S]*?<\/header>/)[0], /pg-brand-slogan/);
  const brandScript = release.precache.find(name => /^core\/brand\.js\?v=/.test(name));
  assert.ok(brandScript);
  for (const page of ["reels.html", "progresso.html"]) {
    const html = files.get(page).toString();
    assert.ok(html.includes(`src="${brandScript}"`));
    assert.ok(html.indexOf(brandScript) < html.indexOf("core/papiragram-auth.js"));
  }
});

test("reels.html não bloqueia o head com scripts síncronos nem carrega dev/ ou KaTeX no boot", () => {
  const sourceReels = fs.readFileSync(require("node:path").join(__dirname, "..", "reels.html"), "utf8");
  const builtReels = files.get("reels.html").toString();
  for (const [label, html] of [["source", sourceReels], ["dist", builtReels]]) {
    const head = html.match(/<head>[\s\S]*?<\/head>/i)?.[0] || "";
    const externalScripts = [...head.matchAll(/<script\b([^>]*\bsrc\s*=[^>]*)>/gi)].map(m => m[1]);
    assert.ok(externalScripts.length > 0, label + " deve possuir scripts externos");
    for (const attrs of externalScripts) {
      assert.match(attrs, /\bdefer\b/i, label + " script sem defer no head: " + attrs);
      assert.doesNotMatch(attrs, /\bsrc\s*=\s*["']dev\//i, label + " não deve carregar dev/ estaticamente");
      assert.doesNotMatch(attrs, /katex\.min\.js/i, label + " não deve carregar KaTeX no boot");
    }
  }
});

function worker() {
  const events = new Map();
  const stores = new Map();
  let offline = false;
  let corrupt = false;
  const requests = [];
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        async put(url, response) { store.set(String(url), response); },
        async match(url) { return store.get(String(url))?.clone(); }
      };
    },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); }
  };
  vm.runInNewContext(files.get("sw.js").toString(), {
    URL, Request, Response, AbortController, setTimeout, clearTimeout, crypto: webcrypto, caches,
    self: {
      location: { href: origin + "/sw.js" },
      clients: { async claim() {} },
      async skipWaiting() {},
      addEventListener(type, callback) { events.set(type, callback); }
    },
    async fetch(request) {
      if (offline) throw Error("offline");
      const name = new URL(request.url).pathname.slice(1);
      requests.push(name);
      if (corrupt && name === "reels.html") return new Response("wrong release");
      const body = files.get(name);
      return body ? new Response(body, { headers: { "content-type": name.endsWith(".webp") ? "image/webp" : name.endsWith(".html") ? "text/html" : "text/plain" } }) :
        new Response(null, { status: 404 });
    }
  });
  return {
    stores, events, requests,
    setOffline() { offline = true; },
    corruptShell() { corrupt = true; },
    install() { let work; events.get("install")({ waitUntil: value => { work = value; } }); return work; },
    request(path, mode = "same-origin") {
      let result;
      events.get("fetch")({
        request: { url: origin + path, mode, method: "GET", headers: new Headers() },
        respondWith(value) { result = value; }
      });
      return result;
    }
  };
}

test("saída estática só inclui arquivos públicos e protege a rota curta", () => {
  const config = JSON.parse(fs.readFileSync("vercel.json", "utf8"));
  assert.equal(config.outputDirectory, "dist");
  assert.deepEqual(config.redirects.find(route => route.source === "/reels"),
    { source: "/reels", destination: "/reels.html", permanent: true });
  assert.ok(config.rewrites.some(route => route.destination.startsWith("/api/desafio")));
  for (const name of files.keys()) {
    assert.doesNotMatch(name, /^(?:supabase|metodologia|docs|tools|dev|tests|api)\/|^design-system\/tools\/|\.sql$/);
  }
  for (const page of ["reels.html", "loja.html", "ligas.html"]) {
    assert.doesNotMatch(files.get(page).toString(), /teste-onboarding|papiragram-(?:test-bank|onboarding-test)/);
  }
  assert.ok(release.precache.some(name => /^core\/papiragram-progresso\.js\?v=/.test(name)));
  assert.ok(release.precache.some(name => /^core\/papiragram-share-card\.js\?v=/.test(name)));
  assert.ok(!release.precache.some(name => name.startsWith("core/papiragram-progress.js")));
  const secrets = entries.filter(entry => entry.tier === "secret").map(entry => entry.badge_image);
  assert.deepEqual(secrets, Array.from({ length: 30 }, (_, index) =>
    `assets/achievements/s${String(index + 1).padStart(2, "0")}.webp`));
  const medals = new Set(entries.map(entry => entry.badge_image));
  assert.equal(medals.size, 45);
  for (const medal of medals) {
    assert.equal(files.get(medal).toString("ascii", 8, 12), "WEBP");
    assert.ok(release.precache.includes(medal), medal);
  }
  assert.ok(release.precache.reduce((size, name) => size + files.get(name.split("?")[0]).length, 0) < 5 * 1024 * 1024);
});

test("shell e scripts da mesma publicação funcionam offline sem misturar versões", async () => {
  const app = worker();
  await app.install();
  assert.ok(app.events.has("message"), "o worker aceita ativação quando o cliente encontra uma versão em espera");
  assert.ok(!app.requests.some(name => name.startsWith("assets/avatars/")));
  const avatar = "/assets/avatars/lingua-portuguesa.webp";
  assert.equal((await app.request(avatar)).status, 200);
  app.setOffline();
  assert.equal((await app.request("/assets/achievements/s11.webp")).status, 200);
  assert.equal((await app.request("/assets/achievements/t01-detox-de-algoritmo.webp")).status, 200);
  assert.equal((await app.request(avatar)).status, 200);
  const page = await app.request("/progresso.html?node=123", "navigate");
  assert.equal(await page.text(), files.get("progresso.html").toString());
  const current = release.precache.find(name => name.startsWith("core/papiragram-progresso.js?"));
  assert.equal((await app.request("/" + current)).status, 200);
  assert.equal(app.request("/core/papiragram-progresso.js?v=old"), undefined);
  const redirect = await app.request("/reels?tab=perfil", "navigate");
  assert.equal(redirect.headers.get("location"), origin + "/reels.html?tab=perfil");
  assert.equal(app.request("/api/desafio?slug=abc"), undefined);
});

test("publicação incompleta preserva o cache anterior", async () => {
  const app = worker();
  const oldCache = "papiro-ia-shell-anterior";
  app.stores.set(oldCache, new Map());
  app.corruptShell();
  await assert.rejects(app.install(), /Arquivo de outra publicação: reels\.html/);
  assert.deepEqual([...app.stores.keys()], [oldCache]);
});

test("as duas PWAs publicam ícones com as dimensões declaradas e permitem zoom", () => {
  function verifyPng(path, size) {
    const png = files.get(path);
    assert.ok(png, path);
    assert.equal(png.toString("ascii", 12, 16), "IHDR", path);
    assert.equal(png.readUInt32BE(16), size, path);
    assert.equal(png.readUInt32BE(20), size, path);
    return png;
  }

  for (const [manifestPath, start] of [
    ["manifest.webmanifest", "./index.html"],
    ["papiragram.webmanifest", "./reels.html"]
  ]) {
    const manifest = JSON.parse(files.get(manifestPath));
    assert.equal(manifest.display, "standalone");
    assert.equal(manifest.orientation, "portrait");
    assert.equal(manifest.start_url, start);
    assert.match(manifest.theme_color, /^#[a-f\d]{6}$/i);
    assert.match(manifest.background_color, /^#[a-f\d]{6}$/i);
    for (const size of [192, 512]) {
      const icon = manifest.icons.find(icon => icon.sizes === size + "x" + size && !icon.purpose);
      assert.ok(icon);
      verifyPng(icon.src, size);
    }
    const maskable = manifest.icons.find(icon => icon.purpose === "maskable");
    assert.ok(maskable);
    assert.equal(verifyPng(maskable.src, 512)[25], 2, "RGB opaco");
    assert.ok(!release.precache.includes(maskable.src));
  }

  for (const page of release.pages) {
    const html = files.get(page).toString();
    const viewport = html.match(/<meta name="viewport"[^>]+>/)[0];
    assert.match(viewport, /viewport-fit=cover/);
    assert.doesNotMatch(viewport, /maximum-scale|user-scalable/);
    assert.match(html, /<meta name="theme-color" content="#[a-f\d]{6}">/i);
    const icon = html.match(/rel="apple-touch-icon" sizes="180x180" href="([^"]+)"/);
    assert.ok(icon, page);
    verifyPng(icon[1], 180);
  }
});
