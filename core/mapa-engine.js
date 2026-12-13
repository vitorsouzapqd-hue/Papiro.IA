(function () {
  function svgIcon(name, size) {
    size = size || 14;
    var common = 'width="' + size + '" height="' + size + '" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    if (name === "check") return "<svg " + common + '><path d="M3.2 8.4L6.4 11.6L12.8 4.8"/></svg>';
    if (name === "x") return "<svg " + common + '><path d="M4.2 4.2L11.8 11.8M11.8 4.2L4.2 11.8"/></svg>';
    if (name === "chevron-right") return "<svg " + common + '><path d="M6 3.5L10.5 8L6 12.5"/></svg>';
    if (name === "arrow-left") return "<svg " + common + '><path d="M12.5 8H3.5M7 4.5L3.5 8L7 11.5"/></svg>';
    if (name === "arrow-right") return "<svg " + common + '><path d="M3.5 8H12.5M9 4.5L12.5 8L9 11.5"/></svg>';
    if (name === "plus") return "<svg " + common + '><path d="M8 3.5V12.5M3.5 8H12.5"/></svg>';
    if (name === "minus") return "<svg " + common + '><path d="M3.5 8H12.5"/></svg>';
    if (name === "alert") return "<svg " + common + '><path d="M8 2.4L14 13H2L8 2.4Z"/><path d="M8 6.4V9.2"/><circle cx="8" cy="11.3" r="0.6" fill="currentColor" stroke="none"/></svg>';
    if (name === "map") return "<svg " + common + '><circle cx="4" cy="4" r="1.8"/><circle cx="12" cy="4" r="1.8"/><circle cx="8" cy="12" r="1.8"/><path d="M5.4 5.2L7 10.4M10.6 5.2L9 10.4"/></svg>';
    if (name === "graduation") return "<svg " + common + '><path d="M1.5 6.5L8 3.5L14.5 6.5L8 9.5Z"/><path d="M4.2 8.2V11.2C4.2 12.2 5.9 13 8 13C10.1 13 11.8 12.2 11.8 11.2V8.2"/><path d="M14.5 6.5V10.5"/></svg>';
    if (name === "eye-off") return "<svg " + common + '><path d="M2 2L14 14"/><path d="M6.8 6.9A2 2 0 0 0 9.1 9.2"/><path d="M1.8 8C3.2 5.2 5.4 3.8 8 3.8c1 0 1.9.2 2.7.6"/><path d="M14.2 8C13.3 9.8 11.8 11.2 10 11.8"/></svg>';
    if (name === "moon") return "<svg " + common + '><path d="M13 9.6A5.2 5.2 0 0 1 6.4 3 5.5 5.5 0 1 0 13 9.6Z"/></svg>';
    return "";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  window.mhInitMapa = function (cfg) {
    var rootEl = document.getElementById("app") || document.body;
    var homeHref = cfg.homeHref || (window.location.pathname.indexOf("/materias/") !== -1 ? "../../../index.html" : "index.html");
    var ROOT_LESSON = cfg.rootLesson;
    var BRANCHES = cfg.branches || [];
    var QUIZ_QUESTIONS = cfg.quiz || [];
    var pageTitle = cfg.title || document.title;
    var subtitle = cfg.subtitle || "Selecione um tópico para ler";
    var rootBadge = cfg.rootBadge || "Fundamento";
    var rootIcon = cfg.rootIcon || "book-open";
    var rootTitle = cfg.rootTitle || pageTitle;
    var rootSubText = cfg.rootSub || "Visão geral do assunto";
    var storagePrefix = cfg.storageKey || "mh_mapa_v1";
    var initialExpanded = cfg.initialBranch || (BRANCHES[0] ? BRANCHES[0].id : "");

    var ALL_LESSONS = [ROOT_LESSON];
    BRANCHES.forEach(function (b) {
      b.items.forEach(function (it) {
        ALL_LESSONS.push(Object.assign({}, it, {
          branchId: b.id,
          branchTitle: b.title,
          colorVar: b.colorVar
        }));
      });
    });

    var totalItems = Math.max(1, ALL_LESSONS.length - 1);

    if (!document.getElementById("mh-mapa-topbar-style")) {
      var st = document.createElement("style");
      st.id = "mh-mapa-topbar-style";
      st.textContent =
        "[data-tip]{position:relative;}" +
        "[data-tip]:hover::after,[data-tip]:focus-visible::after{" +
          "content:attr(data-tip);position:absolute;top:calc(100% + 6px);left:50%;transform:translateX(-50%);" +
          "white-space:nowrap;padding:4px 8px;border-radius:6px;font-size:11px;font-weight:600;" +
          "background:var(--foreground);color:var(--background);pointer-events:none;z-index:60;" +
          "box-shadow:0 4px 12px color-mix(in srgb,var(--foreground) 18%,transparent);" +
        "}" +
        ".mh-zen-header{position:fixed;top:0;left:0;right:0;z-index:50;transform:translateY(-100%);transition:transform 0.24s cubic-bezier(0.22,1,0.36,1);}" +
        ".mh-zen-header.mh-zen-reveal{transform:translateY(0);}" +
        "#zen-hover-zone{position:fixed;top:0;left:0;right:0;height:20px;z-index:45;}";
      document.head.appendChild(st);
    }

    rootEl.innerHTML =
      '<div class="mh-full-viewport flex flex-col overflow-hidden bg-[var(--background)]">' +
        '<div id="zen-hover-zone" class="hidden" aria-hidden="true"></div>' +
        '<header id="mapa-header" class="shrink-0 bg-[var(--card)] border-b border-[var(--border)] shadow-sm z-20">' +
          '<div class="h-1 w-full bg-[var(--primary)]"></div>' +
          '<div class="max-w-5xl mx-auto px-4 sm:px-6">' +
            '<div class="py-1.5 border-b border-[var(--border)] flex items-center justify-center">' +
              '<h1 class="text-xs font-medium text-[var(--muted-foreground)] truncate text-center">' + escapeHtml(pageTitle) + '</h1>' +
            '</div>' +
            '<div class="h-12 flex items-center justify-between gap-3">' +
              '<div class="flex items-center gap-2.5 shrink-0">' +
                '<a href="' + homeHref + '" aria-label="Voltar ao Papiro IA" data-tip="Voltar ao Acervo" class="inline-flex items-center justify-center w-9 h-9 sm:w-8 sm:h-8 -ml-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors no-underline">' +
                  '<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 8H3.5M7 4.5L3.5 8L7 11.5"/></svg>' +
                '</a>' +
                '<div role="tablist" aria-label="Alternar visualização" class="inline-flex items-center bg-[var(--background)] rounded-xl p-0.5 border border-[var(--border)]">' +
                  '<button id="btn-tab-map" type="button" role="tab" aria-selected="true" aria-label="Mapa mental" data-tip="Mapa mental" class="inline-flex items-center justify-center w-8 h-7 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] transition-colors">' + svgIcon("map", 15) + '</button>' +
                  '<button id="btn-tab-quiz" type="button" role="tab" aria-selected="false" aria-label="Treinar regras" data-tip="Treinar regras rápidas" class="inline-flex items-center justify-center w-8 h-7 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors">' + svgIcon("graduation", 15) + '</button>' +
                '</div>' +
              '</div>' +
              '<div class="flex items-center gap-3 min-w-0">' +
                '<div id="map-progress-wrap" class="hidden sm:flex items-center gap-2 shrink-0" data-tip="Tópicos lidos">' +
                  '<div class="w-16 h-1.5 rounded-full bg-[var(--background)] border border-[var(--border)] overflow-hidden">' +
                    '<div id="map-progress-bar" class="h-full bg-[var(--primary)] transition-all duration-200" style="width: 0%;"></div>' +
                  '</div>' +
                  '<span id="progress-pill" class="text-xs font-semibold tabular-nums text-[var(--muted-foreground)]">0/' + totalItems + '</span>' +
                '</div>' +
                '<label class="sr-only" for="search-input">Buscar regra</label>' +
                '<input id="search-input" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="Filtrar regras ou exemplos..." class="hidden sm:block w-44 md:w-56 px-2.5 py-1.5 rounded-lg text-xs bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] placeholder-[var(--placeholder)]" />' +
              '</div>' +
              '<div class="flex items-center gap-1.5 shrink-0">' +
                '<button id="btn-map-theme" type="button" aria-label="Alternar tema" data-tip="Alternar tema claro/escuro" class="inline-flex items-center justify-center w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)] transition-colors">' +
                  svgIcon("moon", 14) +
                '</button>' +
                '<button id="btn-map-zen" type="button" aria-pressed="false" aria-label="Modo Zen (Z)" data-tip="Modo Zen · ocultar barra (Z)" class="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)] transition-colors">' +
                  svgIcon("eye-off", 14) +
                '</button>' +
              '</div>' +
            '</div>' +
            '<div id="mobile-search-row" class="sm:hidden flex items-center gap-2 pb-2.5">' +
              '<label class="sr-only" for="search-input-mobile">Buscar regra</label>' +
              '<input id="search-input-mobile" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="Filtrar regras ou exemplos..." class="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] placeholder-[var(--placeholder)]" />' +
              '<span id="progress-pill-mobile" class="text-xs font-medium tabular-nums text-[var(--muted-foreground)] shrink-0">0/' + totalItems + '</span>' +
            '</div>' +
          '</div>' +
        '</header>' +
        '<main id="view-map" class="flex-1 min-h-0 flex flex-col desktop-split relative overflow-hidden">' +
          '<section id="map-scroll" aria-label="Mapa mental" class="flex-1 min-h-0 overflow-auto relative px-4 sm:px-6 lg:px-8 py-4 sm:py-6">' +
            '<div class="max-w-4xl mx-auto mb-5 flex flex-wrap items-center justify-between gap-2">' +
              '<span class="text-xs text-[var(--muted-foreground)]">' + escapeHtml(subtitle) + '</span>' +
              '<div class="flex items-center gap-2">' +
                '<button id="btn-expand-all" type="button" class="px-3.5 py-1.5 rounded-lg text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] bg-[var(--card)] border border-[var(--border)] transition-colors duration-200">Expandir tudo</button>' +
                '<button id="btn-collapse-all" type="button" class="px-3.5 py-1.5 rounded-lg text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] bg-[var(--card)] border border-[var(--border)] transition-colors duration-200">Recolher</button>' +
              '</div>' +
            '</div>' +
            '<div id="mindmap-stage" class="relative mx-auto max-w-4xl pb-16 sm:pb-8">' +
              '<svg id="mindmap-svg" class="pointer-events-none absolute inset-0 w-full h-full z-0" aria-hidden="true"></svg>' +
              '<div class="relative z-10 flex flex-col md:flex-row md:items-center gap-6 md:gap-10">' +
                '<div class="shrink-0 flex md:justify-center">' +
                  '<button id="root-node" type="button" class="node-btn text-left rounded-2xl border px-4 py-4 w-full md:w-[210px]">' +
                    '<div class="flex items-center justify-between gap-2">' +
                      '<span class="inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-md bg-[var(--primary)] text-[var(--primary-foreground)]">' +
                        '<i data-lucide="' + escapeHtml(rootIcon) + '" class="w-3.5 h-3.5"></i>' +
                        '<span>' + escapeHtml(rootBadge) + '</span>' +
                      '</span>' +
                      '<span id="root-chevron" class="text-[var(--primary)]"></span>' +
                    '</div>' +
                    '<div class="text-[18px] font-semibold tracking-[-0.02em] text-[var(--foreground)] leading-snug mt-2">' + escapeHtml(rootTitle) + '</div>' +
                    '<div id="root-sub" class="text-xs mt-1 leading-normal">' + escapeHtml(rootSubText) + '</div>' +
                  '</button>' +
                '</div>' +
                '<div id="branches-col" class="flex-1 min-w-0 space-y-4"></div>' +
              '</div>' +
            '</div>' +
          '</section>' +
          '<div id="mobile-reopen-bar" class="mobile-reopen-bar shrink-0 px-4 py-2.5 bg-[var(--card)] border-t border-[var(--border)] flex items-center justify-between gap-3 z-20">' +
            '<div class="flex items-center gap-2.5 min-w-0">' +
              '<span id="mini-dot" class="w-2 h-2 rounded-full bg-[var(--primary)] shrink-0"></span>' +
              '<span id="mini-title" class="text-xs font-medium text-[var(--foreground)] truncate"></span>' +
            '</div>' +
            '<button id="btn-reopen-reader" type="button" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--primary)] text-[var(--primary-foreground)] shrink-0">Abrir leitura</button>' +
          '</div>' +
          '<div id="reader-backdrop" class="reader-backdrop hidden fixed inset-0 bg-[var(--overlay)] z-30 transition-opacity"></div>' +
          '<aside id="reader-pane" aria-label="Explicação do tópico" class="reader-pane fixed inset-x-0 bottom-0 mh-map-reader bg-[var(--card)] border-t border-[var(--border)] rounded-t-2xl flex flex-col z-40 translate-y-full transition-transform duration-200">' +
            '<div id="reader-header" class="shrink-0 px-5 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2 transition-colors duration-200">' +
              '<div class="flex items-center gap-2 min-w-0">' +
                '<span id="reader-dot" class="w-2.5 h-2.5 rounded-full bg-[var(--primary)] shrink-0"></span>' +
                '<span id="reader-branch" class="text-xs font-semibold truncate"></span>' +
              '</div>' +
              '<button id="btn-close-reader" type="button" aria-label="Fechar painel de leitura" class="mobile-close-btn px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--background)] text-[var(--foreground)] border border-[var(--border)] shrink-0 transition-colors duration-200">Fechar</button>' +
            '</div>' +
            '<div id="reader-body" class="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-5"></div>' +
            '<div class="shrink-0 px-5 py-3 border-t border-[var(--border)] flex items-center justify-between gap-2 bg-[var(--card)]">' +
              '<button id="btn-prev-node" type="button" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)] disabled:opacity-40 transition-colors"><span id="icon-prev"></span><span>Anterior</span></button>' +
              '<button id="btn-mark-done" type="button" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors border"></button>' +
              '<button id="btn-next-node" type="button" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)] disabled:opacity-40 transition-colors"><span>Próximo</span><span id="icon-next"></span></button>' +
            '</div>' +
          '</aside>' +
        '</main>' +
        '<section id="view-quiz" aria-label="Treino de questões" class="hidden flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">' +
          '<div class="max-w-2xl mx-auto space-y-4">' +
            '<div class="bg-[var(--card)] rounded-xl border border-[var(--border)] p-4 space-y-3">' +
              '<div class="flex items-center justify-between gap-2">' +
                '<div>' +
                  '<h2 class="text-[var(--foreground)]">Treino rápido — Certo ou Errado</h2>' +
                  '<p class="text-xs text-[var(--muted-foreground)] mt-0.5">' + QUIZ_QUESTIONS.length + ' afirmações com os pontos do mapa.</p>' +
                '</div>' +
                '<button id="btn-reset-quiz" type="button" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)] transition-colors">Reiniciar</button>' +
              '</div>' +
              '<div class="space-y-1.5">' +
                '<div class="flex justify-between text-xs tabular-nums text-[var(--muted-foreground)]">' +
                  '<span id="quiz-progress-text">0 de ' + QUIZ_QUESTIONS.length + ' respondidas</span>' +
                  '<span id="quiz-score-text" class="font-medium text-[var(--foreground)]">0 acertos</span>' +
                '</div>' +
                '<div class="w-full h-1.5 rounded-full bg-[var(--background)] overflow-hidden">' +
                  '<div id="quiz-progress-bar" class="h-full bg-[var(--primary)] transition-all duration-200" style="width: 0%;"></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div id="quiz-list" class="space-y-3 pb-6"></div>' +
          '</div>' +
        '</section>' +
      '</div>';

    var expandedBranches = new Set(initialExpanded ? [initialExpanded] : []);
    var reviewedIds = new Set();
    var currentLessonId = "root";
    var searchQuery = "";
    var quizAnswered = new Map();

    var branchesCol = document.getElementById("branches-col");
    var svgEl = document.getElementById("mindmap-svg");
    var stageEl = document.getElementById("mindmap-stage");
    var rootNodeEl = document.getElementById("root-node");
    var rootChevron = document.getElementById("root-chevron");
    var readerPane = document.getElementById("reader-pane");
    var readerHeader = document.getElementById("reader-header");
    var readerBackdrop = document.getElementById("reader-backdrop");
    var rootSub = document.getElementById("root-sub");
    var readerDot = document.getElementById("reader-dot");
    var readerBranch = document.getElementById("reader-branch");
    var readerBody = document.getElementById("reader-body");
    var progressPill = document.getElementById("progress-pill");
    var progressPillMobile = document.getElementById("progress-pill-mobile");
    var mapProgressBar = document.getElementById("map-progress-bar");
    var mapProgressWrap = document.getElementById("map-progress-wrap");
    var mobileSearchRow = document.getElementById("mobile-search-row");
    var miniDot = document.getElementById("mini-dot");
    var miniTitle = document.getElementById("mini-title");
    var btnReopenReader = document.getElementById("btn-reopen-reader");
    var btnMarkDone = document.getElementById("btn-mark-done");
    var btnPrevNode = document.getElementById("btn-prev-node");
    var btnNextNode = document.getElementById("btn-next-node");
    var btnCloseReader = document.getElementById("btn-close-reader");
    var searchInput = document.getElementById("search-input");
    var searchInputMobile = document.getElementById("search-input-mobile");
    var viewMap = document.getElementById("view-map");
    var viewQuiz = document.getElementById("view-quiz");
    var btnTabMap = document.getElementById("btn-tab-map");
    var btnTabQuiz = document.getElementById("btn-tab-quiz");
    var elMapaHeader = document.getElementById("mapa-header");
    var elZenHoverZone = document.getElementById("zen-hover-zone");
    var btnMapTheme = document.getElementById("btn-map-theme");
    var btnMapZen = document.getElementById("btn-map-zen");
    var isMapZen = false;

    function toggleMapZen() {
      isMapZen = !isMapZen;
      elMapaHeader.classList.toggle("mh-zen-header", isMapZen);
      elMapaHeader.classList.remove("mh-zen-reveal");
      elZenHoverZone.classList.toggle("hidden", !isMapZen);
      btnMapZen.setAttribute("aria-pressed", isMapZen ? "true" : "false");
      btnMapZen.style.borderColor = isMapZen ? "var(--primary)" : "";
      btnMapZen.style.color = isMapZen ? "var(--primary)" : "";
      btnMapZen.style.background = isMapZen ? "color-mix(in srgb, var(--primary) 12%, var(--background))" : "";
      requestAnimationFrame(drawConnectors);
    }

    elZenHoverZone.addEventListener("mouseenter", function () {
      if (isMapZen) elMapaHeader.classList.add("mh-zen-reveal");
    });
    elMapaHeader.addEventListener("mouseleave", function () {
      if (isMapZen) elMapaHeader.classList.remove("mh-zen-reveal");
    });
    btnMapZen.addEventListener("click", toggleMapZen);
    btnMapTheme.addEventListener("click", function () {
      if (window.mhMotion && window.mhMotion.toggleTheme) {
        window.mhMotion.toggleTheme(btnMapTheme);
        return;
      }
      var isDark = document.documentElement.getAttribute("data-theme") === "dark";
      var next = isDark ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("mh-estudos-theme", next);
    });

    document.getElementById("icon-prev").innerHTML = svgIcon("arrow-left", 14);
    document.getElementById("icon-next").innerHTML = svgIcon("arrow-right", 14);
    rootChevron.innerHTML = svgIcon("chevron-right", 14);

    try {
      JSON.parse(localStorage.getItem(storagePrefix + "_done") || "[]").forEach(function (id) { reviewedIds.add(id); });
      JSON.parse(localStorage.getItem(storagePrefix + "_quiz") || "[]").forEach(function (pair) { quizAnswered.set(pair[0], pair[1]); });
    } catch (e) {}

    function saveState() {
      try {
        localStorage.setItem(storagePrefix + "_done", JSON.stringify(Array.from(reviewedIds)));
        localStorage.setItem(storagePrefix + "_quiz", JSON.stringify(Array.from(quizAnswered.entries())));
      } catch (e) {}
    }

    var lastFocusedBeforeDrawer = null;
    function openMobileDrawer() {
      if (window.innerWidth < 960) {
        lastFocusedBeforeDrawer = document.activeElement;
        readerBackdrop.classList.remove("hidden");
        readerPane.classList.remove("translate-y-full");
        readerPane.setAttribute("role", "dialog");
        readerPane.setAttribute("aria-modal", "true");
        btnCloseReader.focus({ preventScroll: true });
      }
    }

    function closeMobileDrawer() {
      readerBackdrop.classList.add("hidden");
      readerPane.classList.add("translate-y-full");
      readerPane.removeAttribute("role");
      readerPane.removeAttribute("aria-modal");
      if (lastFocusedBeforeDrawer && typeof lastFocusedBeforeDrawer.focus === "function") {
        lastFocusedBeforeDrawer.focus({ preventScroll: true });
        lastFocusedBeforeDrawer = null;
      }
    }

    function updateProgress() {
      var doneItems = Array.from(reviewedIds).filter(function (id) { return id !== "root"; }).length;
      var pct = Math.round((doneItems / totalItems) * 100);
      progressPill.textContent = doneItems + "/" + totalItems;
      progressPillMobile.textContent = doneItems + "/" + totalItems;
      mapProgressBar.style.width = pct + "%";
    }

    function itemMatches(item, branch) {
      if (!searchQuery.trim()) return true;
      var q = searchQuery.trim().toLowerCase();
      var parts = [branch.title, item.title, item.hint, item.explanation, item.trap]
        .concat((item.bullets || []).map(function (b) { return typeof b === "string" ? b : b.label + " " + b.text; }))
        .concat((item.examples || []).map(function (e) { return e.text; }))
        .concat((item.trapExamples || []).map(function (e) { return e.text; }));
      return parts.join(" ").toLowerCase().indexOf(q) !== -1;
    }

    function renderExampleRows(items, warnTone) {
      return (items || []).map(function (ex) {
        var isOk = ex.ok;
        var bg = warnTone
          ? "color-mix(in srgb, var(--warning) 16%, var(--card))"
          : isOk ? "color-mix(in srgb, var(--success) 10%, var(--background))" : "color-mix(in srgb, var(--error) 10%, var(--background))";
        var brd = warnTone
          ? "color-mix(in srgb, var(--warning) 35%, var(--border))"
          : isOk ? "color-mix(in srgb, var(--success) 28%, var(--border))" : "color-mix(in srgb, var(--error) 28%, var(--border))";
        var iconColor = isOk ? "var(--success)" : "var(--error)";
        return '<li class="px-3 py-2 rounded-lg border flex items-start gap-2.5 text-[var(--foreground)]" style="background-color:' + bg + '; border-color:' + brd + ';">' +
          '<span class="mt-1 shrink-0" style="color:' + iconColor + ';">' + svgIcon(isOk ? "check" : "x", 15) + '</span>' +
          '<span class="leading-snug">' + escapeHtml(ex.text) + "</span></li>";
      }).join("");
    }

    function drawConnectors() {
      svgEl.style.width = "100%";
      svgEl.style.height = "100%";
      var stageRect = stageEl.getBoundingClientRect();
      var w = stageEl.scrollWidth;
      var h = stageEl.scrollHeight;
      svgEl.setAttribute("viewBox", "0 0 " + w + " " + h);
      svgEl.style.width = w + "px";
      svgEl.style.height = h + "px";

      if (window.innerWidth < 768) {
        svgEl.innerHTML = "";
        return;
      }

      var rootRect = rootNodeEl.getBoundingClientRect();
      var rx = rootRect.right - stageRect.left;
      var ry = rootRect.top - stageRect.top + rootRect.height / 2;
      var paths = "";

      BRANCHES.forEach(function (branch) {
        var bEl = document.getElementById("branch-" + branch.id);
        if (!bEl) return;
        var bRect = bEl.getBoundingClientRect();
        var bxLeft = bRect.left - stageRect.left;
        var by = bRect.top - stageRect.top + bRect.height / 2;
        var cx1 = rx + (bxLeft - rx) * 0.52;

        paths += '<path d="M ' + rx + " " + ry + " C " + cx1 + " " + ry + ", " + cx1 + " " + by + ", " + bxLeft + " " + by + '" fill="none" stroke="var(' + branch.colorVar + ')" stroke-width="2.5" stroke-opacity="0.82" />';
        paths += '<circle cx="' + bxLeft + '" cy="' + by + '" r="3" fill="var(' + branch.colorVar + ')" fill-opacity="0.95" />';

        var bxRight = bRect.right - stageRect.left;
        branch.items.forEach(function (item) {
          var iEl = document.getElementById("leaf-" + item.id);
          if (!iEl) return;
          var iRect = iEl.getBoundingClientRect();
          var ixLeft = iRect.left - stageRect.left;
          var iy = iRect.top - stageRect.top + iRect.height / 2;
          var cx2 = bxRight + (ixLeft - bxRight) * 0.52;

          paths += '<path d="M ' + bxRight + " " + by + " C " + cx2 + " " + by + ", " + cx2 + " " + iy + ", " + ixLeft + " " + iy + '" fill="none" stroke="var(' + branch.colorVar + ')" stroke-width="1.75" stroke-opacity="0.62" />';
          paths += '<circle cx="' + ixLeft + '" cy="' + iy + '" r="2.25" fill="var(' + branch.colorVar + ')" fill-opacity="0.8" />';
        });
      });

      svgEl.innerHTML = paths;
    }

    function renderTree() {
      var isRootSelected = currentLessonId === "root";
      rootNodeEl.setAttribute("aria-current", isRootSelected ? "step" : "false");
      rootNodeEl.style.borderColor = isRootSelected ? "var(--primary)" : "color-mix(in srgb, var(--primary) 55%, var(--border))";
      rootNodeEl.style.backgroundColor = isRootSelected
        ? "color-mix(in srgb, var(--primary) 18%, var(--card))"
        : "color-mix(in srgb, var(--primary) 10%, var(--card))";
      rootSub.style.color = "color-mix(in srgb, var(--foreground) 76%, var(--primary))";

      var html = "";
      BRANCHES.forEach(function (branch) {
        var visibleItems = branch.items.filter(function (it) { return itemMatches(it, branch); });
        if (searchQuery.trim() && visibleItems.length === 0) return;

        var isOpen = searchQuery.trim() ? true : expandedBranches.has(branch.id);
        var bCol = "var(" + branch.colorVar + ")";
        var branchLead = branch.icon
          ? '<span class="shrink-0 flex items-center justify-center" style="color:' + bCol + ';"><i data-lucide="' + escapeHtml(branch.icon) + '" class="w-4 h-4"></i></span>'
          : '<span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:' + bCol + ';"></span>';

        var leavesHtml = !isOpen ? "" : '<div class="flex-1 min-w-0 pl-4 md:pl-0 border-l md:border-l-0 space-y-2" style="border-color:color-mix(in srgb,' + bCol + ' 55%,var(--border));">' +
          visibleItems.map(function (item, itemIdx) {
            var selected = item.id === currentLessonId;
            var done = reviewedIds.has(item.id);
            var leafStyle = selected
              ? "border-color:" + bCol + "; background-color:color-mix(in srgb," + bCol + " 20%,var(--card));"
              : "border-color:color-mix(in srgb," + bCol + " 28%,var(--border)); background-color:color-mix(in srgb," + bCol + " 5%,var(--card));";
            var badgeInner = item.icon
              ? '<span class="shrink-0 w-6 h-6 rounded-md flex items-center justify-center mt-0.5" style="color:' + bCol + '; background-color:color-mix(in srgb,' + bCol + ' 16%,var(--card));"><i data-lucide="' + escapeHtml(item.icon) + '" class="w-3.5 h-3.5"></i></span>'
              : '<span class="shrink-0 w-5 h-5 rounded-md text-xs font-semibold tabular-nums flex items-center justify-center mt-0.5" style="color:' + bCol + '; background-color:color-mix(in srgb,' + bCol + ' 16%,var(--card));">' + (itemIdx + 1) + '</span>';
            return '<button id="leaf-' + item.id + '" type="button" data-select-lesson="' + item.id + '" aria-current="' + (selected ? "step" : "false") + '" style="' + leafStyle + '" class="node-btn w-full text-left rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 border">' +
              '<div class="min-w-0 flex items-start gap-2.5">' + badgeInner +
                '<div class="min-w-0">' +
                  '<div class="text-sm font-medium text-[var(--foreground)] leading-snug ' + (done ? "opacity-75" : "") + '">' + escapeHtml(item.title.replace(/^\d+\.\s*/, "")) + '</div>' +
                  '<div class="text-xs truncate mt-0.5" style="color:color-mix(in srgb,var(--foreground) 68%,' + bCol + ');">' + escapeHtml(item.hint) + '</div>' +
                '</div>' +
              '</div>' +
              '<span class="shrink-0" style="color:' + (done ? "var(--success)" : bCol) + ';">' + svgIcon(done ? "check" : "chevron-right", 14) + '</span>' +
            '</button>';
          }).join("") +
        '</div>';

        html += '<div class="flex flex-col md:flex-row md:items-center gap-3 md:gap-8">' +
          '<button id="branch-' + branch.id + '" type="button" data-toggle-branch="' + branch.id + '" aria-expanded="' + isOpen + '" style="border-color:' + (isOpen ? bCol : "color-mix(in srgb," + bCol + " 50%,var(--border))") + "; background-color:" + (isOpen ? "color-mix(in srgb," + bCol + " 18%,var(--card))" : "color-mix(in srgb," + bCol + " 11%,var(--card))") + ';" class="node-btn shrink-0 md:w-[205px] text-left rounded-xl border px-3.5 py-3">' +
            '<div class="flex items-center justify-between gap-2">' +
              '<span class="flex items-center gap-2 min-w-0">' + branchLead + '<span class="text-sm font-semibold text-[var(--foreground)] truncate">' + escapeHtml(branch.title) + '</span></span>' +
              '<span class="shrink-0 w-6 h-6 rounded-md flex items-center justify-center" style="color:' + bCol + '; background-color:color-mix(in srgb,' + bCol + ' 16%,var(--card));">' + svgIcon(isOpen ? "minus" : "plus", 14) + '</span>' +
            '</div>' +
            '<div class="text-xs mt-1 pl-4" style="color:color-mix(in srgb,var(--foreground) 74%,' + bCol + ');">' + escapeHtml(branch.hint) + '</div>' +
          '</button>' +
          leavesHtml +
        '</div>';
      });

      if (!html) {
        html = '<div class="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6 text-center space-y-2"><p class="text-sm text-[var(--muted-foreground)]">Nenhum tópico encontrado para "' + escapeHtml(searchQuery) + '".</p><button type="button" id="btn-clear-search" class="text-xs font-medium text-[var(--primary)] hover:underline">Limpar busca</button></div>';
      }

      branchesCol.innerHTML = html;
      var clearBtn = document.getElementById("btn-clear-search");
      if (clearBtn) clearBtn.addEventListener("click", function () { handleSearchInput(""); });

      branchesCol.querySelectorAll("[data-toggle-branch]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var bid = btn.dataset.toggleBranch;
          if (expandedBranches.has(bid)) expandedBranches.delete(bid);
          else expandedBranches.add(bid);
          renderTree();
        });
      });

      branchesCol.querySelectorAll("[data-select-lesson]").forEach(function (btn) {
        btn.addEventListener("click", function () { selectLesson(btn.dataset.selectLesson, true); });
      });

      if (window.lucide) window.lucide.createIcons();
      requestAnimationFrame(drawConnectors);
    }

    function selectLesson(id, openDrawerOnMobile) {
      currentLessonId = id;
      var idx = ALL_LESSONS.findIndex(function (l) { return l.id === id; });
      var lesson = ALL_LESSONS[idx] || ROOT_LESSON;
      if (lesson.branchId) expandedBranches.add(lesson.branchId);

      var lCol = "var(" + lesson.colorVar + ")";
      readerHeader.style.backgroundColor = "color-mix(in srgb, " + lCol + " 14%, var(--card))";
      readerDot.style.backgroundColor = lCol;
      readerBranch.textContent = lesson.branchTitle;
      readerBranch.style.color = "color-mix(in srgb, var(--foreground) 80%, " + lCol + ")";
      miniDot.style.backgroundColor = lCol;
      miniTitle.textContent = lesson.title;

      var isDone = reviewedIds.has(lesson.id);
      btnMarkDone.innerHTML = isDone ? svgIcon("check", 14) + "<span>Revisado</span>" : "<span>Marcar revisado</span>";
      btnMarkDone.style.backgroundColor = isDone ? "color-mix(in srgb, var(--success) 18%, var(--card))" : "";
      btnMarkDone.style.borderColor = isDone ? "var(--success)" : "";
      btnMarkDone.style.color = isDone ? "var(--success)" : "";
      btnMarkDone.className = isDone
        ? "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors border"
        : "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:border-[var(--primary)]";

      btnPrevNode.disabled = idx <= 0;
      btnNextNode.disabled = idx >= ALL_LESSONS.length - 1;

      var bulletsHtml = "";
      if (lesson.bullets && lesson.bullets.length) {
        var isStr = typeof lesson.bullets[0] === "string";
        bulletsHtml = '<ul class="space-y-2 text-[15px] text-[var(--foreground)] leading-[1.6] ' + (isStr ? "list-disc pl-5" : "") + '">' +
          lesson.bullets.map(function (b) {
            if (typeof b === "string") return "<li>" + escapeHtml(b) + "</li>";
            return '<li class="px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)]"><span class="font-semibold text-[var(--foreground)]">' + escapeHtml(b.label) + ':</span><span class="text-[var(--muted-foreground)]"> ' + escapeHtml(b.text) + "</span></li>";
          }).join("") +
        "</ul>";
      }

      readerBody.innerHTML =
        '<div class="w-full space-y-5">' +
          '<div class="flex items-start justify-between gap-3">' +
            '<h2 class="text-[var(--foreground)]">' + escapeHtml(lesson.title) + '</h2>' +
            '<span class="text-xs font-medium px-2.5 py-0.5 rounded-md border shrink-0 mt-0.5" style="color:' + lCol + '; border-color:color-mix(in srgb,' + lCol + ' 45%,var(--border)); background-color:color-mix(in srgb,' + lCol + ' 14%,var(--card));">' + escapeHtml(lesson.tag) + '</span>' +
          '</div>' +
          '<div class="text-[15px] text-[var(--foreground)] leading-[1.6] whitespace-pre-line">' + escapeHtml(lesson.explanation) + '</div>' +
          bulletsHtml +
          '<div class="pt-4 border-t border-[var(--border)] space-y-2.5">' +
            '<div class="text-xs font-semibold text-[var(--muted-foreground)]">Exemplos</div>' +
            '<ul class="space-y-2 text-[15px]">' + renderExampleRows(lesson.examples, false) + '</ul>' +
          '</div>' +
          '<div class="p-3.5 rounded-xl border space-y-2.5" style="border-color:color-mix(in srgb,var(--warning) 50%,var(--border)); background-color:color-mix(in srgb,var(--warning) 10%,var(--background));">' +
            '<div class="flex items-center gap-1.5 text-xs font-semibold" style="color:var(--warning);">' + svgIcon("alert", 14) + '<span>Pegadinha de prova</span></div>' +
            '<p class="text-[15px] text-[var(--foreground)] leading-[1.6]">' + escapeHtml(lesson.trap) + '</p>' +
            (lesson.trapExamples && lesson.trapExamples.length ? '<ul class="space-y-1.5 text-[14px]">' + renderExampleRows(lesson.trapExamples, true) + '</ul>' : "") +
          '</div>' +
        '</div>';

      readerBody.scrollTop = 0;
      if (window.mhMotion && readerBody.firstElementChild) {
        window.mhMotion.enterQuestion(readerBody.firstElementChild);
      }
      renderTree();
      var targetEl = id === "root" ? rootNodeEl : document.getElementById("leaf-" + id);
      if (targetEl) {
        var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        targetEl.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
      }
      if (openDrawerOnMobile) openMobileDrawer();
    }

    function renderQuiz() {
      var answeredCount = quizAnswered.size;
      var hits = 0;
      quizAnswered.forEach(function (choice, idx) {
        if (QUIZ_QUESTIONS[idx] && choice === QUIZ_QUESTIONS[idx].answer) hits++;
      });

      document.getElementById("quiz-progress-text").textContent = answeredCount + " de " + QUIZ_QUESTIONS.length + " respondidas";
      document.getElementById("quiz-score-text").textContent = hits + " acertos";
      document.getElementById("quiz-progress-bar").style.width = ((answeredCount / Math.max(1, QUIZ_QUESTIONS.length)) * 100) + "%";

      var list = document.getElementById("quiz-list");
      list.innerHTML = QUIZ_QUESTIONS.map(function (item, idx) {
        var isAns = quizAnswered.has(idx);
        var userChoice = quizAnswered.get(idx);
        var isCorrect = isAns && userChoice === item.answer;
        var stT = isAns && userChoice === true
          ? (item.answer === true ? "background-color:color-mix(in srgb,var(--success) 16%,var(--card));border-color:var(--success);color:var(--success);" : "background-color:color-mix(in srgb,var(--error) 16%,var(--card));border-color:var(--error);color:var(--error);")
          : "";
        var stF = isAns && userChoice === false
          ? (item.answer === false ? "background-color:color-mix(in srgb,var(--success) 16%,var(--card));border-color:var(--success);color:var(--success);" : "background-color:color-mix(in srgb,var(--error) 16%,var(--card));border-color:var(--error);color:var(--error);")
          : "";
        return '<div class="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 space-y-3">' +
          '<div class="flex items-start gap-2.5"><span class="text-xs font-medium tabular-nums text-[var(--muted-foreground)] mt-0.5 shrink-0">' + (idx + 1) + '.</span><p class="text-[15px] font-medium text-[var(--foreground)] leading-snug">' + escapeHtml(item.q) + '</p></div>' +
          '<div class="flex items-center gap-2">' +
            '<button type="button" data-quiz="' + idx + '" data-val="true" style="' + stT + '" class="px-4 py-1.5 rounded-lg border text-xs font-medium transition-colors ' + (isAns && userChoice === true ? "" : "bg-[var(--background)] border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)]") + '">Certo</button>' +
            '<button type="button" data-quiz="' + idx + '" data-val="false" style="' + stF + '" class="px-4 py-1.5 rounded-lg border text-xs font-medium transition-colors ' + (isAns && userChoice === false ? "" : "bg-[var(--background)] border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)]") + '">Errado</button>' +
          '</div>' +
          (isAns ? '<div class="pt-2.5 border-t border-[var(--border)] text-xs leading-relaxed flex items-start gap-2"><span class="mt-0.5 shrink-0" style="color:' + (isCorrect ? "var(--success)" : "var(--error)") + ';">' + svgIcon(isCorrect ? "check" : "x", 14) + '</span><span class="text-[var(--foreground)]"><strong style="color:' + (isCorrect ? "var(--success)" : "var(--error)") + ';">' + (isCorrect ? "Acertou." : "Errou.") + '</strong> ' + escapeHtml(item.explanation) + '</span></div>' : "") +
        '</div>';
      }).join("");

      list.querySelectorAll("[data-quiz]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          quizAnswered.set(Number(btn.dataset.quiz), btn.dataset.val === "true");
          saveState();
          renderQuiz();
        });
      });
    }

    rootNodeEl.addEventListener("click", function () { selectLesson("root", true); });
    btnReopenReader.addEventListener("click", openMobileDrawer);
    btnCloseReader.addEventListener("click", closeMobileDrawer);
    readerBackdrop.addEventListener("click", closeMobileDrawer);

    btnMarkDone.addEventListener("click", function () {
      if (reviewedIds.has(currentLessonId)) reviewedIds.delete(currentLessonId);
      else reviewedIds.add(currentLessonId);
      saveState();
      updateProgress();
      selectLesson(currentLessonId, false);
    });

    btnPrevNode.addEventListener("click", function () {
      var idx = ALL_LESSONS.findIndex(function (l) { return l.id === currentLessonId; });
      if (idx > 0) selectLesson(ALL_LESSONS[idx - 1].id, false);
    });

    btnNextNode.addEventListener("click", function () {
      var idx = ALL_LESSONS.findIndex(function (l) { return l.id === currentLessonId; });
      if (idx < ALL_LESSONS.length - 1) selectLesson(ALL_LESSONS[idx + 1].id, false);
    });

    document.getElementById("btn-expand-all").addEventListener("click", function () {
      BRANCHES.forEach(function (b) { expandedBranches.add(b.id); });
      renderTree();
    });

    document.getElementById("btn-collapse-all").addEventListener("click", function () {
      expandedBranches.clear();
      renderTree();
    });

    function handleSearchInput(val) {
      searchQuery = val;
      searchInput.value = val;
      searchInputMobile.value = val;
      renderTree();
    }

    searchInput.addEventListener("input", function (e) { handleSearchInput(e.target.value); });
    searchInputMobile.addEventListener("input", function (e) { handleSearchInput(e.target.value); });

    var tabActiveCls = "inline-flex items-center justify-center w-8 h-7 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] transition-colors";
    var tabIdleCls = "inline-flex items-center justify-center w-8 h-7 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors";

    btnTabMap.addEventListener("click", function () {
      btnTabMap.className = tabActiveCls;
      btnTabQuiz.className = tabIdleCls;
      btnTabMap.setAttribute("aria-selected", "true");
      btnTabQuiz.setAttribute("aria-selected", "false");
      viewMap.classList.remove("hidden");
      searchInput.classList.add("sm:block");
      mapProgressWrap.classList.add("sm:flex");
      mobileSearchRow.classList.remove("hidden");
      viewQuiz.classList.add("hidden");
      requestAnimationFrame(drawConnectors);
    });

    btnTabQuiz.addEventListener("click", function () {
      btnTabQuiz.className = tabActiveCls;
      btnTabMap.className = tabIdleCls;
      btnTabQuiz.setAttribute("aria-selected", "true");
      btnTabMap.setAttribute("aria-selected", "false");
      viewMap.classList.add("hidden");
      searchInput.classList.remove("sm:block");
      mapProgressWrap.classList.remove("sm:flex");
      mobileSearchRow.classList.add("hidden");
      viewQuiz.classList.remove("hidden");
    });

    document.getElementById("btn-reset-quiz").addEventListener("click", function () {
      quizAnswered.clear();
      saveState();
      renderQuiz();
    });

    window.addEventListener("keydown", function (e) {
      var isTyping = document.activeElement === searchInput || document.activeElement === searchInputMobile;
      if (e.key.toLowerCase() === "z" && !isTyping) {
        toggleMapZen();
        return;
      }
      if (e.key === "Escape" && !e.defaultPrevented) {
        closeMobileDrawer();
      } else if (!isTyping && !viewMap.classList.contains("hidden")) {
        var idx = ALL_LESSONS.findIndex(function (l) { return l.id === currentLessonId; });
        if (e.key === "ArrowRight" && idx < ALL_LESSONS.length - 1) {
          selectLesson(ALL_LESSONS[idx + 1].id, false);
        } else if (e.key === "ArrowLeft" && idx > 0) {
          selectLesson(ALL_LESSONS[idx - 1].id, false);
        }
      }
    });

    var ro = new ResizeObserver(function () { requestAnimationFrame(drawConnectors); });
    ro.observe(stageEl);
    window.addEventListener("resize", function () {
      if (window.innerWidth >= 960) closeMobileDrawer();
      requestAnimationFrame(drawConnectors);
    });

    updateProgress();
    selectLesson("root", false);
    if (window.mhMotion) {
      window.mhMotion.stagger(rootEl.querySelectorAll(".node-btn, [data-select-lesson]"), { y: 14, scale: 0.93, step: 0.025 });
    }
    renderQuiz();
  };
})();
