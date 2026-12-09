/*
  Biblioteca privada de conteúdos do usuário (Papiro IA).
  Armazena matérias, baterias e mapas mentais em `mh-estudos-library` (localStorage),
  sincronizada por conta via core/sync.js (RLS no Supabase).
*/
(function () {
  "use strict";

  var KEY = "mh-estudos-library";

  function getRevision() {
    return localStorage.getItem(KEY);
  }

  function safeParse(raw) {
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }

  function slugify(str) {
    return String(str || "item")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "item";
  }

  function loadStore() {
    var data = safeParse(getRevision());
    if (data && typeof data === "object" && data.items && typeof data.items === "object" && !Array.isArray(data.items)) {
      return data;
    }
    return { items: {} };
  }

  function saveStore(store) {
    localStorage.setItem(KEY, JSON.stringify(store));
    try {
      window.ESTUDOS_CATALOG = buildCatalog();
    } catch (e) {}
    return store;
  }

  function normalizeEntry(raw) {
    if (!raw || typeof raw !== "object") return null;
    var cfg = raw.config && typeof raw.config === "object" ? raw.config : null;
    var kind = raw.kind;

    if (!cfg && (Array.isArray(raw.bank) || (raw.branches && raw.rootLesson))) {
      cfg = raw;
    }
    if (!kind && cfg) {
      if (Array.isArray(cfg.bank)) kind = "bateria";
      else if (cfg.rootLesson || Array.isArray(cfg.branches)) kind = "mapa";
    }
    if (kind !== "bateria" && kind !== "mapa") return null;
    if (!cfg) return null;

    if (kind === "bateria" && (!Array.isArray(cfg.bank) || cfg.bank.length === 0)) return null;
    if (kind === "mapa" && (!cfg.rootLesson || !Array.isArray(cfg.branches))) return null;

    var subject = String(raw.subject || cfg.subject || "Geral").trim() || "Geral";
    var topic = String(raw.topic || cfg.topic || "Assunto geral").trim() || "Assunto geral";
    var title = String(raw.title || cfg.title || (kind === "mapa" ? "Mapa mental" : "Bateria de questões")).trim();
    var category = String(raw.category || cfg.category || (kind === "mapa" ? "Mapa mental" : "Treino rápido")).trim();
    var qCount = kind === "bateria" ? cfg.bank.length : 0;
    var badge = String(raw.badge || (kind === "mapa" ? "Mapa mental" : (category + " · " + qCount + "Q"))).trim();
    var meta = String(raw.meta || cfg.subtitle || cfg.meta || (kind === "mapa" ? "Mapa mental interativo com regras rápidas" : (qCount + " questões comentadas"))).trim();

    var id = raw.id ? String(raw.id).trim() : "";
    if (!id) {
      id = "lib/" + slugify(subject) + "/" + slugify(topic) + "/" + kind + "-" + slugify(title) + "-" + Date.now().toString(36);
    }

    var cleanCfg = Object.assign({}, cfg, {
      title: cfg.title || (topic + " · " + title),
      homeHref: "index.html"
    });
    if (kind === "mapa" && !cleanCfg.storageKey) {
      cleanCfg.storageKey = "mh_mapa_" + slugify(id);
    }

    return {
      id: id,
      kind: kind,
      subject: subject,
      topic: topic,
      category: category,
      title: title,
      meta: meta,
      badge: badge,
      config: cleanCfg,
      updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : Date.now(),
      deleted: false
    };
  }

  function listItems() {
    var store = loadStore();
    var out = [];
    Object.keys(store.items).forEach(function (id) {
      var it = store.items[id];
      if (it && !it.deleted && it.config) out.push(it);
    });
    return out;
  }

  function getItem(id, snapshot) {
    if (!id) return null;
    var store = snapshot || loadStore();
    var it = store.items[id];
    if (!it || it.deleted || !it.config) return null;
    return it;
  }

  function saveItem(raw) {
    var entry = normalizeEntry(raw);
    if (!entry) throw new Error("Conteúdo inválido. Verifique se o JSON tem subject, topic, title e bank (bateria) ou rootLesson/branches (mapa).");
    var store = loadStore();
    store.items[entry.id] = entry;
    saveStore(store);
    return entry;
  }

  function removeItem(id) {
    var store = loadStore();
    if (!store.items[id]) return false;
    store.items[id] = { id: id, deleted: true, updatedAt: Date.now() };
    saveStore(store);
    return true;
  }

  function importPayload(payload) {
    var obj = typeof payload === "string" ? safeParse(payload) : payload;
    if (!obj || typeof obj !== "object") {
      throw new Error("JSON inválido. Verifique se o texto está completo e sem vírgulas sobrando.");
    }

    var list = [];
    if (Array.isArray(obj)) {
      list = obj;
    } else if (Array.isArray(obj.items)) {
      list = obj.items;
    } else if (obj.items && typeof obj.items === "object") {
      list = Object.keys(obj.items).map(function (k) { return obj.items[k]; });
    } else {
      list = [obj];
    }

    var store = loadStore();
    var imported = 0;
    var skipped = 0;
    var firstItem = null;

    list.forEach(function (raw) {
      if (raw && raw.deleted) return;
      var entry = normalizeEntry(raw);
      if (!entry) {
        skipped += 1;
        return;
      }
      store.items[entry.id] = entry;
      imported += 1;
      if (!firstItem) firstItem = entry;
    });

    if (imported === 0) {
      throw new Error("Nenhum item válido encontrado no JSON (precisa de bank para bateria ou rootLesson + branches para mapa).");
    }

    saveStore(store);
    return { imported: imported, skipped: skipped, firstItem: firstItem };
  }

  function exportPackage() {
    return {
      format: "papiro-library-v1",
      exportedAt: new Date().toISOString(),
      items: listItems()
    };
  }

  function buildCatalog() {
    var items = listItems();
    var subjectMap = {};
    var subjectOrder = [];

    items.forEach(function (it) {
      if (!subjectMap[it.subject]) {
        subjectMap[it.subject] = { topicMap: {}, topicOrder: [] };
        subjectOrder.push(it.subject);
      }
      var sEntry = subjectMap[it.subject];
      if (!sEntry.topicMap[it.topic]) {
        sEntry.topicMap[it.topic] = [];
        sEntry.topicOrder.push(it.topic);
      }
      var page = it.kind === "mapa" ? "mapa.html" : "bateria.html";
      sEntry.topicMap[it.topic].push({
        id: it.id,
        kind: it.kind,
        category: it.category,
        title: it.title,
        meta: it.meta,
        badge: it.badge,
        href: page + "?id=" + encodeURIComponent(it.id)
      });
    });

    return subjectOrder.map(function (subj) {
      var sEntry = subjectMap[subj];
      return {
        subject: subj,
        topics: sEntry.topicOrder.map(function (tp) {
          return {
            topic: tp,
            items: sEntry.topicMap[tp]
          };
        })
      };
    });
  }

  window.mhLibraryLoad = loadStore;
  window.mhLibraryGetRevision = getRevision;
  window.mhLibraryList = listItems;
  window.mhLibraryGetItem = getItem;
  window.mhLibrarySaveItem = saveItem;
  window.mhLibraryRemoveItem = removeItem;
  window.mhLibraryImportPayload = importPayload;
  window.mhLibraryExportPackage = exportPackage;
  window.mhLibraryBuildCatalog = buildCatalog;
})();
