const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

const root = fs.realpathSync(path.join(__dirname, ".."));
const pages = [
  "index.html", "bateria.html", "mapa.html", "caderno-erros.html", "simulado.html",
  "painel.html", "guia.html", "reels.html", "progresso.html", "loja.html",
  "ligas.html", "studio.html"
];
const fileGroups = {
  core: /\.js$/,
  styles: /\.css$/,
  "design-system": /\.css$/,
  "design-system/fonts": /\.woff2$|^OFL\.txt$/,
  "design-system/icons": /^lucide\.min\.js$/,
  "design-system/motion": /^motion\.min\.js$/,
  "design-system/vendor": /^tailwindcss\.min\.js$/,
  "assets/achievements": /\.webp$/,
  "assets/avatars": /\.webp$/,
  "assets/brand": /\.png$/,
  "assets/reels": /\.jpg$/,
  icons: /\.png$/
};
const dependencyAssets = {
  "node_modules/katex/dist/katex.min.js": "design-system/vendor/katex.min.js",
  "node_modules/katex/LICENSE": "design-system/vendor/katex.LICENSE"
};
const base = new URL("https://www.example.invalid/");
const devBlock = /<!-- dev-only:start -->[\s\S]*?<!-- dev-only:end -->/g;
const devClientBlock = /\/\* dev-only:start \*\/[\s\S]*?\/\* dev-only:end \*\//g;
const fingerprint = bytes => createHash("sha256").update(bytes).digest("hex").slice(0, 16);

function preparePublic() {
  const names = [...pages, "favicon.ico", "manifest.webmanifest", "papiragram.webmanifest"];
  for (const [folder, pattern] of Object.entries(fileGroups)) {
    for (const entry of fs.readdirSync(path.join(root, folder), { withFileTypes: true })) {
      if (entry.isFile() && pattern.test(entry.name)) names.push(folder + "/" + entry.name);
    }
  }
  names.push(...Object.values(dependencyAssets));
  const assetSources = new Map(Object.entries(dependencyAssets).map(([source, target]) => [target, source]));
  const files = new Map(names.sort().map(name => [name, fs.readFileSync(path.join(root, assetSources.get(name) || name))]));
  for (const [name, data] of files) {
    if (!name.startsWith("core/") || !name.endsWith(".js")) continue;
    const source = data.toString("utf8").replace(devClientBlock, "")
      .replace(/\b(?:window|root)\.PAPIRAGRAM_LOCAL_ONBOARDING\b/g, "false")
      .replace(/\b(?:window|root)\.mhPapiragram(?:OnboardingTest|TestBank)\b/g, "undefined");
    if (/dev-only:|PAPIRAGRAM_LOCAL_ONBOARDING|checkout-demo-paid|checkout-requested/.test(source)) {
      throw Error(name + " contém controles de desenvolvimento");
    }
    files.set(name, Buffer.from(source));
  }
  const worker = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  const releaseHash = createHash("sha256").update(worker).update(fs.readFileSync(__filename));
  for (const [name, data] of files) releaseHash.update(name + "\0").update(data).update("\n");
  const version = releaseHash.digest("hex").slice(0, 16);
  const client = files.get("core/pwa.js").toString("utf8");
  const marker = 'const APP_VERSION = "local";';
  if (!client.includes(marker)) throw Error("Marcador da versão PWA ausente");
  files.set("core/pwa.js", Buffer.from(client.replace(marker, 'const APP_VERSION = "' + version + '";')));
  // Ícones de instalação/aba, licenças, imagens OpenGraph, manifests e KaTeX (sob demanda)
  // não pertencem ao precache inicial; KaTeX mantém checksum verificado em RELEASE.checksums.
  // Uma página que referencia o Tailwind local ainda o adiciona ao precache com hash abaixo.
  const onDemandVerified = new Set([
    "design-system/vendor/katex.min.js"
  ]);
  const nonShellPrecache = new Set([
    "design-system/fonts/OFL.txt",
    "design-system/vendor/katex.LICENSE",
    "design-system/vendor/tailwindcss.min.js",
    "assets/brand/apple-touch-icon.png",
    "assets/brand/favicon-32.png",
    "assets/brand/papiragram-social.png",
    "assets/brand/papiro-icon-192.png",
    "assets/brand/papiro-icon-512.png",
    "favicon.ico",
    "icons/icon-180.png",
    "icons/icon-256.png",
    "icons/icon-512.png",
    "icons/og-share-256.png",
    "manifest.webmanifest",
    "papiragram.webmanifest",
    ...onDemandVerified
  ]);
  const precache = new Set(names.filter(name => !name.startsWith("assets/avatars/") &&
    !name.startsWith("assets/reels/") && !name.endsWith("-maskable-512.png") &&
    !nonShellPrecache.has(name)));
  const assetVersions = new Map();

  for (const page of pages) {
    const html = files.get(page).toString("utf8").replace(devBlock, "");
    if (/dev-only:|papiragram-(?:onboarding-test|test-bank)\.js/.test(html)) {
      throw Error(page + " contém arquivos de desenvolvimento");
    }
    const markup = /<!--[\s\S]*?-->|<(?:script|style)\b[^>]*>[\s\S]*?<\/\s*(?:script|style)\s*>|<(?:link|a|img|source)\b[^>]*>/gi;
    const output = html.replace(markup, tag => tag.replace(/^(<(?:script|link|a|img|source)\b[^>]*?\s(?:src|href)\s*=\s*)(["'])([^"']+)\2/i,
      (attribute, prefix, quote, value) => {
        if (value.startsWith("#")) return attribute;
        const url = new URL(value, base);
        if (url.origin !== base.origin) return attribute;
        const source = url.pathname.slice(1) || "index.html";
        const file = dependencyAssets[source] || source;
        if (!files.has(file)) throw Error(page + ": referência local ausente: " + value);
        if (!/\.(css|js)$/.test(file)) return attribute;
        url.searchParams.set("v", fingerprint(files.get(file)));
        assetVersions.set(file, url.search);
        precache.delete(file);
        if (!onDemandVerified.has(file)) precache.add(file + url.search);
        return prefix + quote + (dependencyAssets[source] || value.split(/[?#]/)[0]) + url.search + url.hash + quote;
      }));
    files.set(page, Buffer.from(output));
  }

  for (const [file, version] of assetVersions) {
    if ([...precache].filter(name => name.startsWith(file + "?")).some(name => name !== file + version)) {
      throw Error(file + " possui referências conflitantes");
    }
  }
  const checksums = {};
  for (const [name, data] of files) {
    const digest = createHash("sha256").update(data).digest("hex");
    checksums[name] = digest;
  }
  const verifiedKeys = [...precache];
  for (const file of onDemandVerified) {
    verifiedKeys.push(file);
    const versionQuery = assetVersions.get(file);
    if (versionQuery) verifiedKeys.push(file + versionQuery);
  }
  const release = {
    id: version,
    pages,
    precache: [...precache].sort(),
    media: names.filter(name => !precache.has(name) && /\.(webp|jpg|png|ico)$/.test(name)),
    checksums: Object.fromEntries(verifiedKeys.map(name => [name, checksums[name.split("?")[0]]]))
  };
  if (!worker.includes("const RELEASE = null;")) throw Error("Marcador do service worker ausente");
  files.set("sw.js", Buffer.from(worker.replace("const RELEASE = null;", () => "const RELEASE = " + JSON.stringify(release) + ";")));
  return { files, release };
}

function writePublic(files) {
  const output = path.join(root, "dist");
  if (fs.existsSync(output)) {
    if (fs.realpathSync(output) !== output || !fs.statSync(output).isDirectory()) throw Error("Saída inválida");
    for (const name of fs.readdirSync(output)) {
      fs.rmSync(path.join(output, name), { recursive: true });
    }
  } else {
    fs.mkdirSync(output);
  }
  for (const [name, data] of files) {
    const target = path.join(output, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
  }
}

if (require.main === module) {
  const { files, release } = preparePublic();
  writePublic(files);
  console.log("Publicação " + release.id + ": " + files.size + " arquivos em dist/");
}

module.exports = { preparePublic };
