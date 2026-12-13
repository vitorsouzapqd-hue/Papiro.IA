(function () {
  function svgIcon(name, size) {
    size = size || 16;
    var common = 'width="' + size + '" height="' + size + '" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    if (name === "check") return "<svg " + common + '><path d="M3.2 8.4L6.4 11.6L12.8 4.8"/></svg>';
    if (name === "x") return "<svg " + common + '><path d="M4.2 4.2L11.8 11.8M11.8 4.2L4.2 11.8"/></svg>';
    if (name === "arrow-right") return "<svg " + common + '><path d="M3.5 8H12.5M9 4.5L12.5 8L9 11.5"/></svg>';
    if (name === "clock") return "<svg " + common + '><circle cx="8" cy="8" r="5.5"/><path d="M8 5.2V8.2L10.2 9.4"/></svg>';
    if (name === "copy") return "<svg " + common + '><rect x="5.5" y="5.5" width="7.5" height="8" rx="1.5"/><path d="M3.5 10.5H3A1.5 1.5 0 0 1 1.5 9V3A1.5 1.5 0 0 1 3 1.5H9A1.5 1.5 0 0 1 10.5 3v.5"/></svg>';
    if (name === "pause") return "<svg " + common + '><rect x="4" y="3.2" width="2.6" height="9.6" rx="0.8"/><rect x="9.4" y="3.2" width="2.6" height="9.6" rx="0.8"/></svg>';
    if (name === "play") return "<svg " + common + '><path d="M5 3.4L12.4 8L5 12.6Z"/></svg>';
    if (name === "eye-off") return "<svg " + common + '><path d="M2 2L14 14"/><path d="M6.8 6.9A2 2 0 0 0 9.1 9.2"/><path d="M1.8 8C3.2 5.2 5.4 3.8 8 3.8c1 0 1.9.2 2.7.6"/><path d="M14.2 8C13.3 9.8 11.8 11.2 10 11.8"/></svg>';
    if (name === "shield") return "<svg " + common + '><path d="M8 1.8L13 4V7.8C13 11 10.9 13.4 8 14.3C5.1 13.4 3 11 3 7.8V4Z"/></svg>';
    if (name === "shuffle") return "<svg " + common + '><path d="M11 2.8L13.5 5.2L11 7.6"/><path d="M11 8.4L13.5 10.8L11 13.2"/><path d="M2.5 5.2H6L10 10.8H13.5"/><path d="M2.5 10.8H6L7.3 9"/><path d="M9.7 6.3L10 5.2H13.5"/></svg>';
    if (name === "sliders") return "<svg " + common + '><path d="M2.5 4.5H13.5M2.5 8H13.5M2.5 11.5H13.5"/><circle cx="5.5" cy="4.5" r="1.4" fill="currentColor"/><circle cx="10.5" cy="8" r="1.4" fill="currentColor"/><circle cx="6.5" cy="11.5" r="1.4" fill="currentColor"/></svg>';
    if (name === "book") return "<svg " + common + '><path d="M8 3.5V13.5"/><path d="M2.5 3.5C4.5 2.8 6.5 2.8 8 3.5C9.5 2.8 11.5 2.8 13.5 3.5V12.5C11.5 11.8 9.5 11.8 8 12.5C6.5 11.8 4.5 11.8 2.5 12.5Z"/></svg>';
    if (name === "graduation") return "<svg " + common + '><path d="M1.5 6.5L8 3.5L14.5 6.5L8 9.5Z"/><path d="M4.2 8.2V11.2C4.2 12.2 5.9 13 8 13C10.1 13 11.8 12.2 11.8 11.2V8.2"/><path d="M14.5 6.5V10.5"/></svg>';
    if (name === "clipboard") return "<svg " + common + '><rect x="3.5" y="2.8" width="9" height="11.2" rx="1.5"/><path d="M6 2.8h4v1.5H6z"/><path d="M5.8 8.8L7.3 10.3L10.3 7.3"/></svg>';
    if (name === "shield-off") return "<svg " + common + '><path d="M8 1.8L13 4V7.8C13 9.2 12.5 10.5 11.8 11.5"/><path d="M3 4V7.8C3 11 5.1 13.4 8 14.3C9 14 9.9 13.4 10.7 12.7"/><path d="M2 2L14 14"/></svg>';
    if (name === "grid") return "<svg " + common + '><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/></svg>';
    if (name === "flag") return "<svg " + common + '><path d="M3.5 14V2.5"/><path d="M3.5 3h8.5l-1.6 3L12 9H3.5"/></svg>';
    if (name === "note") return "<svg " + common + '><path d="M3 3.5h10v7l-2.5 2.5H3z"/><path d="M10.5 13v-2.5H13"/><path d="M5.5 6.5h5M5.5 9h3.5"/></svg>';
    if (name === "moon") return "<svg " + common + '><path d="M13 9.6A5.2 5.2 0 0 1 6.4 3 5.5 5.5 0 1 0 13 9.6Z"/></svg>';
    if (name === "sun") return "<svg " + common + '><circle cx="8" cy="8" r="2.8"/><path d="M8 2.2v1.3M8 12.5v1.3M3.9 3.9l.9.9M11.2 11.2l.9.9M2.2 8h1.3M12.5 8h1.3M3.9 12.1l.9-.9M11.2 4.8l.9-.9"/></svg>';
    if (name === "more") return "<svg " + common + '><circle cx="3.5" cy="8" r="1.2" fill="currentColor" stroke="none"/><circle cx="8" cy="8" r="1.2" fill="currentColor" stroke="none"/><circle cx="12.5" cy="8" r="1.2" fill="currentColor" stroke="none"/></svg>';
    return "";
  }

  function normalizeItem(raw) {
    if (Array.isArray(raw.options) && typeof raw.correct === "number") {
      return {
        cat: raw.cat || "Geral",
        prompt: raw.prompt || (raw.options.length === 2 ? "Julgue a afirmação (Certo ou Errado):" : "Assinale a alternativa correta:"),
        q: raw.q,
        options: raw.options,
        correct: raw.correct,
        whySteps: Array.isArray(raw.whySteps) ? raw.whySteps : [raw.why || ""].filter(Boolean),
        tip: raw.tip || ""
      };
    }
    return {
      cat: raw.cat || "Geral",
      prompt: raw.prompt || "Julgue a afirmação (Certo ou Errado):",
      q: raw.q,
      options: ["Certo", "Errado"],
      correct: raw.answer ? 0 : 1,
      whySteps: [raw.why || ""].filter(Boolean),
      tip: raw.tip || ""
    };
  }

  window.mhInitBateria = function (cfg) {
    var rootEl = document.getElementById("app") || document.body;
    var homeHref = cfg.homeHref || "../../../index.html";
    var titleText = cfg.title || document.title;
    var panelTitle = cfg.panelTitle || ("Painel — " + titleText);
    var allDoneText = cfg.allDoneText || "Gabaritou a bateria sem nenhum erro ou chute.";
    var shouldShuffleInit = cfg.shuffleOnStart !== false;
    var BANK = (cfg.bank || []).map(normalizeItem);
    var LETTERS = ["A", "B", "C", "D", "E"];

    if (!document.getElementById("mh-bateria-tooltip-style")) {
      var st = document.createElement("style");
      st.id = "mh-bateria-tooltip-style";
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
      '<div class="mh-min-viewport flex flex-col bg-[var(--background)]">' +
        '<div id="zen-hover-zone" class="hidden" aria-hidden="true"></div>' +
        '<header id="bateria-header" class="shrink-0 bg-[var(--card)] border-b border-[var(--border)] shadow-sm">' +
          '<div class="h-1 w-full bg-[var(--primary)]"></div>' +
          '<div class="max-w-3xl mx-auto px-4 sm:px-6">' +
            '<div class="py-1.5 border-b border-[var(--border)] flex items-center justify-center">' +
              '<h1 class="text-xs font-medium text-[var(--muted-foreground)] truncate text-center">' + titleText + '</h1>' +
            '</div>' +
            '<div class="h-12 flex items-center justify-between gap-1.5 sm:gap-3">' +
              '<div class="flex items-center gap-1.5 sm:gap-2.5 shrink-0">' +
                '<a href="' + homeHref + '" aria-label="Voltar ao Papiro IA" data-tip="Voltar ao Acervo" class="inline-flex items-center justify-center w-8 h-8 -ml-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors no-underline">' +
                  '<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 8H3.5M7 4.5L3.5 8L7 11.5"/></svg>' +
                '</a>' +
                '<div role="group" aria-label="Modo da bateria" class="inline-flex items-center bg-[var(--background)] border border-[var(--border)] rounded-xl p-0.5">' +
                  '<button id="btn-mode-train" type="button" aria-label="Modo Treino" data-tip="Modo Treino · explicação imediata" class="inline-flex items-center justify-center w-8 h-7 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] transition-colors">' + svgIcon("graduation", 15) + '</button>' +
                  '<button id="btn-mode-exam" type="button" aria-label="Modo Prova" data-tip="Modo Prova · resultado só no final" class="inline-flex items-center justify-center w-8 h-7 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors">' + svgIcon("clipboard", 15) + '</button>' +
                '</div>' +
              '</div>' +
              '<div class="flex items-center gap-2 sm:gap-4 text-xs font-semibold tabular-nums shrink-0">' +
                '<span id="timer-pill" class="inline-flex items-center gap-1 sm:gap-1.5 text-[var(--foreground)]" data-tip="Tempo decorrido">' +
                  '<span id="icon-clock" class="text-[var(--primary)]"></span>' +
                  '<span id="timer-display">00:00</span>' +
                '</span>' +
                '<span id="header-score-pill" class="hidden sm:inline-flex items-center gap-1.5 text-[var(--success)]" data-tip="Acertos atuais">' +
                  svgIcon("check", 13) +
                  '<span id="header-score">0 acertos</span>' +
                '</span>' +
              '</div>' +
              '<div class="relative flex items-center gap-1 sm:gap-1.5 shrink-0">' +
                '<button id="btn-qnav" type="button" aria-expanded="false" aria-label="Mapa de questões (G)" data-tip="Mapa de questões (G)" class="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)] transition-colors">' +
                  svgIcon("grid", 14) +
                '</button>' +
                '<button id="btn-pause" type="button" aria-label="Pausar (P)" data-tip="Pausar / Retomar (P)" class="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)] transition-colors">' +
                  '<span id="icon-pause">' + svgIcon("pause", 14) + '</span>' +
                '</button>' +
                '<button id="btn-zen" type="button" aria-pressed="false" aria-label="Modo Zen (Z)" data-tip="Modo Zen · ocultar tempo e placar (Z)" class="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)] transition-colors">' +
                  svgIcon("eye-off", 14) +
                '</button>' +
                '<button id="btn-practice" type="button" aria-pressed="false" aria-label="Revisão sem salvar" data-tip="Sem salvar · não altera o histórico" class="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)] transition-colors">' +
                  svgIcon("shield-off", 14) +
                '</button>' +
                '<button id="btn-shuffle" type="button" aria-label="Embaralhar questões" data-tip="Embaralhar questões" class="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)] transition-colors">' +
                  svgIcon("shuffle", 14) +
                '</button>' +
                '<button id="btn-bateria-theme" type="button" aria-label="Alternar tema claro/escuro" data-tip="Alternar tema" class="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)] transition-colors">' +
                  svgIcon("moon", 14) +
                '</button>' +
                '<button id="btn-bateria-more" type="button" aria-expanded="false" aria-label="Mais opções" class="inline-flex sm:hidden items-center justify-center w-8 h-8 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)]">' +
                  svgIcon("more", 14) +
                '</button>' +
                '<div id="bateria-more-menu" class="hidden sm:hidden absolute right-0 top-10 z-40 w-44 p-1.5 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-lg space-y-1">' +
                  '<button id="more-zen" type="button" class="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--background)]">Modo Zen</button>' +
                  '<button id="more-practice" type="button" class="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--background)]">Sem salvar progresso</button>' +
                  '<button id="more-shuffle" type="button" class="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--background)]">Embaralhar questões</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</header>' +
        '<main class="flex-1 flex flex-col justify-start sm:justify-center px-3.5 sm:px-6 lg:px-8 pt-3.5 pb-6 sm:py-6">' +
          '<div class="w-full max-w-2xl mx-auto space-y-3.5 sm:space-y-4">' +
            '<div id="progress-section" class="space-y-1.5">' +
              '<div class="flex items-center justify-between gap-2 text-xs tabular-nums text-[var(--muted-foreground)]">' +
                '<span id="progress-label" class="font-medium">Questão 1 de ' + BANK.length + '</span>' +
                '<span id="streak-pill" class="hidden px-2 py-0.5 rounded-full font-bold text-[var(--success)] border border-[var(--border)] bg-[var(--card)]"></span>' +
                '<span id="progress-pct" class="font-bold text-[var(--primary)]">0%</span>' +
              '</div>' +
              '<div class="w-full h-2 rounded-full bg-[var(--card)] border border-[var(--border)] overflow-hidden">' +
                '<div id="progress-fill" class="h-full bg-[var(--primary)] transition-all duration-200" style="width: 2%;"></div>' +
              '</div>' +
            '</div>' +
            '<div id="filter-banner" class="hidden flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs">' +
              '<span id="filter-banner-text" class="font-medium text-[var(--foreground)]"></span>' +
              '<button id="btn-clear-filter" type="button" class="font-semibold text-[var(--primary)] hover:underline">Ver bateria completa</button>' +
            '</div>' +
            '<section id="qnav-panel" class="hidden bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 space-y-3">' +
              '<div class="flex flex-wrap items-center justify-between gap-2">' +
                '<div class="flex items-center gap-2">' +
                  '<span class="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Navegar</span>' +
                  '<span id="qnav-summary" class="text-xs text-[var(--muted-foreground)] tabular-nums"></span>' +
                '</div>' +
                '<div class="flex items-center gap-2">' +
                  '<button id="btn-qnav-flagged" type="button" aria-pressed="false" class="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs font-medium text-[var(--muted-foreground)] hover:border-[var(--warning)] transition-colors">Só marcadas</button>' +
                  '<button id="btn-qnav-close" type="button" aria-label="Fechar mapa" class="px-2 py-1 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]">Fechar</button>' +
                '</div>' +
              '</div>' +
              '<div id="qnav-grid" class="grid grid-cols-5 sm:grid-cols-10 gap-1.5"></div>' +
            '</section>' +
            '<section id="paused-card" class="hidden bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 text-center space-y-4">' +
              '<h2 class="text-[var(--foreground)]">Treino pausado</h2>' +
              '<p class="text-sm text-[var(--muted-foreground)]">O cronômetro e o tempo da questão atual estão congelados.</p>' +
              '<div><button id="btn-resume" type="button" class="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] transition-opacity duration-200 hover:opacity-90">Retomar treino</button></div>' +
            '</section>' +
            '<section id="question-card" aria-live="polite" class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 sm:p-6 space-y-5">' +
              '<div class="space-y-2">' +
                '<div class="flex items-center justify-between gap-2">' +
                  '<p id="question-prompt" class="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]"></p>' +
                  '<button id="btn-flag-q" type="button" aria-pressed="false" data-tip="Marcar para revisar depois (M)" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium bg-[var(--background)] border-[var(--border)] text-[var(--muted-foreground)] hover:border-[var(--warning)] transition-colors shrink-0">' +
                    svgIcon("flag", 13) +
                    '<span id="btn-flag-label">Revisar</span>' +
                  '</button>' +
                '</div>' +
                '<h2 id="question-text" class="text-[var(--foreground)]"></h2>' +
              '</div>' +
              '<div id="options-container" class="space-y-2.5"></div>' +
              '<div class="flex flex-wrap items-center justify-between gap-2 pt-1">' +
                '<div class="flex flex-wrap items-center gap-2">' +
                  '<button id="btn-prev-q" type="button" class="hidden px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-medium bg-[var(--background)] border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)] transition-colors duration-200">← Anterior</button>' +
                  '<button id="btn-doubt" type="button" aria-pressed="false" class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-medium bg-[var(--background)] border-[var(--border)] text-[var(--muted-foreground)] transition-colors duration-200">' +
                    '<span id="btn-doubt-label">Chutei</span><span class="hidden sm:inline"> (0)</span>' +
                  '</button>' +
                  '<button id="btn-qnote" type="button" aria-expanded="false" data-tip="Anotação pessoal na questão (N)" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium bg-[var(--background)] border-[var(--border)] text-[var(--muted-foreground)] hover:border-[var(--primary)] transition-colors duration-200">' +
                    svgIcon("note", 13) +
                    '<span id="btn-qnote-label">Nota</span>' +
                  '</button>' +
                  '<span id="doubt-hint" class="text-xs text-[var(--muted-foreground)]"></span>' +
                '</div>' +
                '<div class="flex items-center gap-2">' +
                  '<button id="btn-skip-q" type="button" class="hidden px-3 py-1.5 rounded-lg border text-xs font-medium bg-[var(--background)] border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)] transition-colors duration-200">Pular →</button>' +
                  '<button id="btn-submit-answer" type="button" disabled class="hidden px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] transition-opacity duration-200 hover:opacity-90 disabled:opacity-40">Responder</button>' +
                  '<button id="btn-finish-exam" type="button" class="hidden px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--primary)] text-[var(--primary)] bg-[var(--background)] hover:bg-[var(--card)] transition-colors duration-200">Finalizar prova</button>' +
                '</div>' +
              '</div>' +
              '<div id="qnote-box" class="hidden pt-2 space-y-1.5">' +
                '<div class="flex items-center justify-between text-xs text-[var(--muted-foreground)]">' +
                  '<label for="qnote-input" class="font-medium">Anotação pessoal desta questão</label>' +
                  '<span id="qnote-saved-msg"></span>' +
                '</div>' +
                '<textarea id="qnote-input" rows="2" placeholder="Escreva seu macete ou lembrete próprio para esta questão..." class="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"></textarea>' +
              '</div>' +
              '<div id="feedback-box" class="hidden pt-4 border-t border-[var(--border)] space-y-4">' +
                '<div id="feedback-banner" class="p-4 rounded-xl border flex items-start gap-3">' +
                  '<span id="feedback-icon" class="mt-0.5 shrink-0"></span>' +
                  '<div class="space-y-2 text-sm leading-relaxed flex-1 min-w-0">' +
                    '<div id="feedback-status" class="text-xs font-semibold uppercase tracking-wide"></div>' +
                    '<ul id="feedback-steps" class="space-y-1 text-[var(--foreground)]"></ul>' +
                    '<p id="feedback-tip" class="text-xs font-medium text-[var(--muted-foreground)] pt-1 border-t border-[var(--border)]"></p>' +
                  '</div>' +
                '</div>' +
                '<div class="flex justify-end">' +
                  '<button id="btn-next" type="button" class="w-full sm:w-auto justify-center inline-flex items-center gap-2 px-5 py-3 sm:py-2.5 rounded-xl text-sm font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] transition-opacity duration-200 hover:opacity-90">' +
                    '<span id="btn-next-label">Próxima</span>' +
                    '<span id="icon-next"></span>' +
                  '</button>' +
                '</div>' +
              '</div>' +
            '</section>' +
            '<section id="summary-card" class="hidden bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 sm:p-6 space-y-5">' +
              '<div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">' +
                '<div>' +
                  '<h2 class="text-[var(--foreground)]">' + panelTitle + '</h2>' +
                  '<p id="summary-subtitle" class="text-sm text-[var(--muted-foreground)] mt-0.5"></p>' +
                  '<p id="stat-delta" class="hidden text-xs font-semibold tabular-nums text-[var(--primary)] mt-1"></p>' +
                '</div>' +
                '<div id="summary-badge" class="px-3.5 py-1.5 rounded-xl border text-sm font-semibold tabular-nums"></div>' +
              '</div>' +
              '<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">' +
                '<div class="p-3 rounded-xl bg-[var(--background)] space-y-0.5"><div class="text-xs text-[var(--muted-foreground)]">Domínio real</div><div id="stat-acc" class="text-lg font-semibold tabular-nums text-[var(--foreground)]">0%</div><div id="stat-acc-sub" class="text-xs tabular-nums text-[var(--muted-foreground)]">0/0</div></div>' +
                '<div class="p-3 rounded-xl bg-[var(--background)] space-y-0.5"><div class="text-xs text-[var(--muted-foreground)]">Tempo total</div><div id="stat-time" class="text-lg font-semibold tabular-nums text-[var(--foreground)]">00:00</div><div id="stat-avg" class="text-xs tabular-nums text-[var(--muted-foreground)]">0s/questão</div></div>' +
                '<div class="p-3 rounded-xl bg-[var(--background)] space-y-0.5"><div class="text-xs text-[var(--muted-foreground)]">Maior sequência</div><div id="stat-streak" class="text-lg font-semibold tabular-nums text-[var(--foreground)]">0</div><div class="text-xs text-[var(--muted-foreground)]">acertos seguidos</div></div>' +
                '<div class="p-3 rounded-xl bg-[var(--background)] space-y-0.5"><div class="text-xs text-[var(--muted-foreground)]">Velocidade</div><div id="stat-fastest" class="text-lg font-semibold tabular-nums text-[var(--foreground)]">0s</div><div id="stat-slowest" class="text-xs tabular-nums text-[var(--muted-foreground)]">mais lenta: 0s</div></div>' +
              '</div>' +
              '<div class="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs">' +
                '<span class="font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Ritmo de resposta</span>' +
                '<div id="stat-pace" class="tabular-nums text-[var(--foreground)]"></div>' +
              '</div>' +
              '<div class="space-y-2.5">' +
                '<div class="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Raio-X por tema (do mais fraco ao mais forte)</div>' +
                '<div id="stat-categories" class="space-y-2"></div>' +
              '</div>' +
              '<div id="mistakes-wrap" class="space-y-2.5 pt-2 border-t border-[var(--border)]">' +
                '<div class="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Para revisar (erros e chutes)</div>' +
                '<ul id="mistakes-list" class="space-y-2.5 mh-battery-mistakes overflow-y-auto pr-1"></ul>' +
              '</div>' +
              '<div class="flex flex-wrap items-center justify-end gap-2.5 pt-2">' +
                '<button id="btn-copy-metrics" type="button" class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)] transition-colors duration-200"><span id="icon-copy"></span><span id="btn-copy-label">Copiar métricas</span></button>' +
                '<button id="btn-retry-wrong" type="button" class="hidden px-4 py-2.5 rounded-xl text-xs font-semibold border border-[var(--warning)] text-[var(--warning)] transition-colors duration-200">Refazer erros e chutes</button>' +
                '<button id="btn-restart-all" type="button" class="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--primary)] text-[var(--primary-foreground)] transition-opacity duration-200 hover:opacity-90">Recomeçar tudo</button>' +
              '</div>' +
            '</section>' +
            '<p id="kbd-hint" class="hidden sm:block text-center text-xs text-[var(--muted-foreground)]">' +
              '<span class="font-medium text-[var(--foreground)]">1–5 / A–E</span> selecionar (2x riscar) · ' +
              '<span class="font-medium text-[var(--foreground)]">Enter</span> confirmar / próxima · ' +
              '<span class="font-medium text-[var(--foreground)]">0</span> dúvida' +
            '</p>' +
          '</div>' +
        '</main>' +
      '</div>';

    var deck = [];
    var questionStates = [];
    var flaggedMap = {};
    var isQnavOpen = false;
    var isQnavFlaggedOnly = false;
    var activeFilterMode = "";
    var currentIndex = 0;
    var score = 0;
    var answered = false;
    var selectedIndex = -1;
    var mistakes = [];
    var resultsLog = [];
    var currentStreak = 0;
    var bestStreak = 0;
    var questionStartMs = 0;
    var questionAccumMs = 0;
    var isPaused = false;
    var isZen = false;
    var isPracticeOnly = false;
    var isFullRun = true;
    var quizMode = "train";
    var isDoubt = false;
    var guessesCount = 0;
    var lastItemWasCorrect = false;
    var elapsedSeconds = 0;
    var timerInterval = null;
    var lastReportText = "";

    var elProgressSection = document.getElementById("progress-section");
    var elProgressLabel = document.getElementById("progress-label");
    var elProgressPct = document.getElementById("progress-pct");
    var elStreakPill = document.getElementById("streak-pill");
    var elProgressFill = document.getElementById("progress-fill");
    var elHeader = document.getElementById("bateria-header");
    var elZenHoverZone = document.getElementById("zen-hover-zone");
    var elTimerPill = document.getElementById("timer-pill");
    var elHeaderScorePill = document.getElementById("header-score-pill");
    var elHeaderScore = document.getElementById("header-score");
    var elTimerDisplay = document.getElementById("timer-display");
    var elQuestionCard = document.getElementById("question-card");
    var elPausedCard = document.getElementById("paused-card");
    var elBtnPause = document.getElementById("btn-pause");
    var elIconPause = document.getElementById("icon-pause");
    var elBtnZen = document.getElementById("btn-zen");
    var elBtnPractice = document.getElementById("btn-practice");
    var elBtnTheme = document.getElementById("btn-bateria-theme");
    function syncBateriaThemeIcon() {
      if (!elBtnTheme) return;
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      elBtnTheme.innerHTML = svgIcon(dark ? "sun" : "moon", 14);
      elBtnTheme.setAttribute("aria-label", dark ? "Ativar tema claro" : "Ativar tema escuro");
    }
    syncBateriaThemeIcon();
    var elBtnResume = document.getElementById("btn-resume");
    var elQuestionPrompt = document.getElementById("question-prompt");
    var elQuestionText = document.getElementById("question-text");
    var elOptionsContainer = document.getElementById("options-container");
    var elFeedbackBox = document.getElementById("feedback-box");
    var elFeedbackBanner = document.getElementById("feedback-banner");
    var elFeedbackIcon = document.getElementById("feedback-icon");
    var elFeedbackStatus = document.getElementById("feedback-status");
    var elFeedbackSteps = document.getElementById("feedback-steps");
    var elFeedbackTip = document.getElementById("feedback-tip");
    var elBtnNext = document.getElementById("btn-next");
    var elBtnNextLabel = document.getElementById("btn-next-label");
    var elSummaryCard = document.getElementById("summary-card");
    var elSummarySubtitle = document.getElementById("summary-subtitle");
    var elStatDelta = document.getElementById("stat-delta");
    var elSummaryBadge = document.getElementById("summary-badge");
    var elStatAcc = document.getElementById("stat-acc");
    var elStatAccSub = document.getElementById("stat-acc-sub");
    var elStatTime = document.getElementById("stat-time");
    var elStatAvg = document.getElementById("stat-avg");
    var elStatStreak = document.getElementById("stat-streak");
    var elStatFastest = document.getElementById("stat-fastest");
    var elStatSlowest = document.getElementById("stat-slowest");
    var elStatPace = document.getElementById("stat-pace");
    var elStatCategories = document.getElementById("stat-categories");
    var elMistakesWrap = document.getElementById("mistakes-wrap");
    var elMistakesList = document.getElementById("mistakes-list");
    var elBtnRetryWrong = document.getElementById("btn-retry-wrong");
    var elBtnRestartAll = document.getElementById("btn-restart-all");
    var elBtnCopyMetrics = document.getElementById("btn-copy-metrics");
    var elBtnCopyLabel = document.getElementById("btn-copy-label");
    var elIconCopy = document.getElementById("icon-copy");
    var elBtnShuffle = document.getElementById("btn-shuffle");
    var elKbdHint = document.getElementById("kbd-hint");
    var elBtnModeTrain = document.getElementById("btn-mode-train");
    var elBtnModeExam = document.getElementById("btn-mode-exam");
    var elBtnDoubt = document.getElementById("btn-doubt");
    var elBtnDoubtLabel = document.getElementById("btn-doubt-label");
    var elDoubtHint = document.getElementById("doubt-hint");
    var elBtnPrevQ = document.getElementById("btn-prev-q");
    var elBtnSkipQ = document.getElementById("btn-skip-q");
    var elBtnSubmitAnswer = document.getElementById("btn-submit-answer");
    var elBtnFinishExam = document.getElementById("btn-finish-exam");
    var elBtnQnav = document.getElementById("btn-qnav");
    var elQnavPanel = document.getElementById("qnav-panel");
    var elQnavSummary = document.getElementById("qnav-summary");
    var elQnavGrid = document.getElementById("qnav-grid");
    var elBtnQnavFlagged = document.getElementById("btn-qnav-flagged");
    var elBtnQnavClose = document.getElementById("btn-qnav-close");
    var elBtnFlagQ = document.getElementById("btn-flag-q");
    var elBtnFlagLabel = document.getElementById("btn-flag-label");
    var elBtnQnote = document.getElementById("btn-qnote");
    var elBtnQnoteLabel = document.getElementById("btn-qnote-label");
    var elQnoteBox = document.getElementById("qnote-box");
    var elQnoteInput = document.getElementById("qnote-input");
    var elQnoteSavedMsg = document.getElementById("qnote-saved-msg");
    var elFilterBanner = document.getElementById("filter-banner");
    var elFilterBannerText = document.getElementById("filter-banner-text");
    var elBtnClearFilter = document.getElementById("btn-clear-filter");

    document.getElementById("icon-clock").innerHTML = svgIcon("clock", 14);
    document.getElementById("icon-next").innerHTML = svgIcon("arrow-right", 16);
    elIconCopy.innerHTML = svgIcon("copy", 14);

    function formatTime(sec) {
      var m = String(Math.floor(sec / 60)).padStart(2, "0");
      var s = String(sec % 60).padStart(2, "0");
      return m + ":" + s;
    }

    function fmtSec(val) {
      return val.toFixed(1).replace(".", ",") + "s";
    }

    function stopTimer() {
      if (timerInterval !== null) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
    }

    function startTimer(initialSec) {
      stopTimer();
      elapsedSeconds = typeof initialSec === "number" && initialSec > 0 ? initialSec : 0;
      elTimerDisplay.textContent = formatTime(elapsedSeconds);
      timerInterval = setInterval(function () {
        if (isPaused) return;
        elapsedSeconds += 1;
        elTimerDisplay.textContent = formatTime(elapsedSeconds);
      }, 1000);
    }

    function setPaused(nextState) {
      if (!elSummaryCard.classList.contains("hidden")) return;
      if (nextState === isPaused) return;
      isPaused = nextState;
      if (isPaused) {
        if (!answered) questionAccumMs += Math.max(0, Date.now() - questionStartMs);
        elQuestionCard.classList.add("hidden");
        elPausedCard.classList.remove("hidden");
        elIconPause.innerHTML = svgIcon("play", 14);
        elBtnPause.style.borderColor = "var(--primary)";
        elBtnPause.style.color = "var(--primary)";
      } else {
        questionStartMs = Date.now();
        elPausedCard.classList.add("hidden");
        elQuestionCard.classList.remove("hidden");
        elIconPause.innerHTML = svgIcon("pause", 14);
        elBtnPause.style.borderColor = "";
        elBtnPause.style.color = "";
      }
    }

    function togglePause() { setPaused(!isPaused); }

    function togglePractice() {
      isPracticeOnly = !isPracticeOnly;
      elBtnPractice.setAttribute("aria-pressed", isPracticeOnly ? "true" : "false");
      elBtnPractice.style.borderColor = isPracticeOnly ? "var(--warning)" : "";
      elBtnPractice.style.color = isPracticeOnly ? "var(--warning)" : "";
      elBtnPractice.style.background = isPracticeOnly ? "color-mix(in srgb, var(--warning) 12%, var(--background))" : "";
    }

    function toggleZen() {
      isZen = !isZen;
      elHeader.classList.toggle("mh-zen-header", isZen);
      elHeader.classList.remove("mh-zen-reveal");
      elZenHoverZone.classList.toggle("hidden", !isZen);
      elProgressSection.classList.toggle("hidden", isZen || !elSummaryCard.classList.contains("hidden"));
      elKbdHint.classList.toggle("hidden", isZen || !elSummaryCard.classList.contains("hidden"));
      elBtnZen.setAttribute("aria-pressed", isZen ? "true" : "false");
      elBtnZen.style.borderColor = isZen ? "var(--primary)" : "";
      elBtnZen.style.color = isZen ? "var(--primary)" : "";
      elBtnZen.style.background = isZen ? "color-mix(in srgb, var(--primary) 12%, var(--background))" : "";
    }

    elZenHoverZone.addEventListener("mouseenter", function () {
      if (isZen) elHeader.classList.add("mh-zen-reveal");
    });
    elHeader.addEventListener("mouseleave", function () {
      if (isZen) elHeader.classList.remove("mh-zen-reveal");
    });

    function shuffleArray(arr) {
      var copy = arr.slice();
      for (var i = copy.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    }

    function updateModeUi() {
      var isExam = quizMode === "exam";
      elBtnModeTrain.className = !isExam
        ? "inline-flex items-center justify-center w-8 h-7 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] transition-colors"
        : "inline-flex items-center justify-center w-8 h-7 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors";
      elBtnModeExam.className = isExam
        ? "inline-flex items-center justify-center w-8 h-7 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] transition-colors"
        : "inline-flex items-center justify-center w-8 h-7 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors";
    }

    function updateFlagUi() {
      var flagged = Boolean(flaggedMap[currentIndex]);
      elBtnFlagQ.setAttribute("aria-pressed", flagged ? "true" : "false");
      if (flagged) {
        elBtnFlagQ.style.borderColor = "var(--warning)";
        elBtnFlagQ.style.backgroundColor = "color-mix(in srgb, var(--warning) 12%, var(--card))";
        elBtnFlagQ.style.color = "var(--warning)";
        elBtnFlagLabel.textContent = "Marcada";
      } else {
        elBtnFlagQ.style.borderColor = "";
        elBtnFlagQ.style.backgroundColor = "";
        elBtnFlagQ.style.color = "";
        elBtnFlagLabel.textContent = "Revisar";
      }
    }

    function toggleFlagCurrent() {
      if (!elSummaryCard.classList.contains("hidden")) return;
      if (flaggedMap[currentIndex]) delete flaggedMap[currentIndex];
      else flaggedMap[currentIndex] = true;
      updateFlagUi();
      renderQnav();
    }

    function syncQnoteUi(item) {
      var savedNote = (item && window.mhEstudosGetQuestionNote) ? window.mhEstudosGetQuestionNote(item.q) : "";
      elQnoteInput.value = savedNote;
      elQnoteSavedMsg.textContent = "";
      var hasNote = savedNote.trim().length > 0;
      elBtnQnoteLabel.textContent = hasNote ? "Nota •" : "Nota";
      elBtnQnote.style.borderColor = hasNote ? "var(--primary)" : "";
      elBtnQnote.style.color = hasNote ? "var(--primary)" : "";
    }

    function toggleQnoteBox(forceOpen) {
      var willOpen = typeof forceOpen === "boolean" ? forceOpen : elQnoteBox.classList.contains("hidden");
      elQnoteBox.classList.toggle("hidden", !willOpen);
      elBtnQnote.setAttribute("aria-expanded", willOpen ? "true" : "false");
      if (willOpen) elQnoteInput.focus();
    }

    function renderQnav() {
      if (!elQnavGrid || !deck.length) return;
      var total = deck.length;
      var doneCnt = questionStates.filter(function (s) { return s && s.answered; }).length;
      var flagCnt = Object.keys(flaggedMap).filter(function (k) { return flaggedMap[k]; }).length;
      elQnavSummary.textContent = doneCnt + "/" + total + " feitas · " + flagCnt + " marcadas";
      elBtnQnavFlagged.setAttribute("aria-pressed", isQnavFlaggedOnly ? "true" : "false");
      elBtnQnavFlagged.style.borderColor = isQnavFlaggedOnly ? "var(--warning)" : "";
      elBtnQnavFlagged.style.color = isQnavFlaggedOnly ? "var(--warning)" : "";

      elQnavGrid.innerHTML = "";
      for (var i = 0; i < total; i++) {
        var isFlagged = Boolean(flaggedMap[i]);
        if (isQnavFlaggedOnly && !isFlagged) continue;
        (function (idx) {
          var st = questionStates[idx];
          var b = document.createElement("button");
          b.type = "button";
          b.className = "relative h-8 rounded-lg border text-xs font-semibold tabular-nums flex items-center justify-center transition-colors";
          b.textContent = String(idx + 1);
          if (idx === currentIndex) {
            b.style.outline = "2px solid var(--primary)";
            b.style.outlineOffset = "1px";
          }
          if (st && st.answered) {
            if (quizMode === "exam") {
              b.style.backgroundColor = "color-mix(in srgb, var(--primary) 14%, var(--background))";
              b.style.borderColor = "var(--primary)";
              b.style.color = "var(--primary)";
            } else {
              var tone = st.isRight ? (st.isDoubt ? "var(--warning)" : "var(--success)") : "var(--error)";
              b.style.backgroundColor = "color-mix(in srgb, " + tone + " 14%, var(--background))";
              b.style.borderColor = tone;
              b.style.color = tone;
            }
          } else {
            b.style.backgroundColor = "var(--background)";
            b.style.borderColor = "var(--border)";
            b.style.color = "var(--foreground)";
          }
          if (isFlagged) {
            var dot = document.createElement("span");
            dot.className = "absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full";
            dot.style.backgroundColor = "var(--warning)";
            b.appendChild(dot);
          }
          b.addEventListener("click", function () {
            currentIndex = idx;
            isQnavOpen = false;
            elQnavPanel.classList.add("hidden");
            elBtnQnav.setAttribute("aria-expanded", "false");
            renderQuestion();
          });
          elQnavGrid.appendChild(b);
        })(i);
      }
      if (!elQnavGrid.children.length) {
        var emptyP = document.createElement("p");
        emptyP.className = "col-span-full text-xs text-[var(--muted-foreground)] py-1";
        emptyP.textContent = "Nenhuma questão marcada para revisão ainda.";
        elQnavGrid.appendChild(emptyP);
      }
    }

    function toggleQnavPanel() {
      if (!elSummaryCard.classList.contains("hidden")) return;
      isQnavOpen = !isQnavOpen;
      elQnavPanel.classList.toggle("hidden", !isQnavOpen);
      elBtnQnav.setAttribute("aria-expanded", isQnavOpen ? "true" : "false");
      elBtnQnav.style.borderColor = isQnavOpen ? "var(--primary)" : "";
      elBtnQnav.style.color = isQnavOpen ? "var(--primary)" : "";
      if (isQnavOpen) renderQnav();
    }

    function updateDoubtUi() {
      elBtnDoubt.setAttribute("aria-pressed", isDoubt ? "true" : "false");
      if (isDoubt) {
        elBtnDoubt.style.borderColor = "var(--warning)";
        elBtnDoubt.style.backgroundColor = "color-mix(in srgb, var(--warning) 12%, var(--card))";
        elBtnDoubt.style.color = "var(--warning)";
        elBtnDoubtLabel.textContent = "Marcado: chute";
      } else {
        elBtnDoubt.style.borderColor = "var(--border)";
        elBtnDoubt.style.backgroundColor = "var(--background)";
        elBtnDoubt.style.color = "var(--muted-foreground)";
        elBtnDoubtLabel.textContent = "Chutei / dúvida";
      }
    }

    function syncSelectionUi() {
      var btns = elOptionsContainer.querySelectorAll("button");
      btns.forEach(function (b, idx) {
        if (b.getAttribute("data-eliminated") === "true") return;
        if (idx === selectedIndex) {
          b.style.borderColor = "var(--primary)";
          b.style.backgroundColor = "color-mix(in srgb, var(--primary) 10%, var(--background))";
        } else {
          b.style.borderColor = "";
          b.style.backgroundColor = "";
        }
      });
      if (elBtnSubmitAnswer) elBtnSubmitAnswer.disabled = selectedIndex === -1;
    }

    function toggleEliminateBtn(btn, idx) {
      var elim = btn.getAttribute("data-eliminated") === "true";
      if (elim) {
        btn.removeAttribute("data-eliminated");
        btn.style.textDecoration = "";
        btn.style.opacity = "1";
      } else {
        if (selectedIndex === idx) selectedIndex = -1;
        btn.setAttribute("data-eliminated", "true");
        btn.style.textDecoration = "line-through";
        btn.style.opacity = "0.45";
        btn.style.borderColor = "";
        btn.style.backgroundColor = "";
      }
      syncSelectionUi();
    }

    function interactOption(idx) {
      if (answered || isPaused) return;
      var item = deck[currentIndex];
      if (!item || idx < 0 || idx >= item.options.length) return;
      if (item.options.length === 2) {
        handleAnswer(idx);
        return;
      }
      var btns = elOptionsContainer.querySelectorAll("button");
      var btn = btns[idx];
      if (!btn) return;
      if (btn.getAttribute("data-eliminated") === "true") {
        toggleEliminateBtn(btn, idx);
        return;
      }
      if (selectedIndex === idx) {
        toggleEliminateBtn(btn, idx);
        return;
      }
      selectedIndex = idx;
      syncSelectionUi();
    }

    function paintFeedbackBanner(item, isRight, usedDoubt) {
      var tone = isRight ? (usedDoubt ? "var(--warning)" : "var(--success)") : "var(--error)";
      elFeedbackBanner.style.backgroundColor = "color-mix(in srgb, " + tone + " 10%, var(--card))";
      elFeedbackBanner.style.borderColor = "color-mix(in srgb, " + tone + " 35%, var(--border))";
      elFeedbackIcon.innerHTML = svgIcon(isRight ? "check" : "x", 18);
      elFeedbackIcon.style.color = tone;
      var isBinary = item.options.length === 2;
      var gabaritoLabel = isBinary ? item.options[item.correct] : LETTERS[item.correct] + ") " + item.options[item.correct];
      elFeedbackStatus.textContent = isRight
        ? (usedDoubt ? "Acertou no chute — " + gabaritoLabel + " (salva no Caderno)" : "Acertou — " + gabaritoLabel)
        : "Errou — Gabarito: " + gabaritoLabel;
      elFeedbackStatus.style.color = tone;
      elFeedbackSteps.innerHTML = "";
      item.whySteps.forEach(function (step) {
        var li = document.createElement("li");
        li.textContent = item.whySteps.length > 1 ? "• " + step : step;
        elFeedbackSteps.appendChild(li);
      });
      elFeedbackTip.textContent = item.tip;
      elFeedbackTip.style.display = item.tip ? "" : "none";
      elFeedbackBox.classList.remove("hidden");
      if (window.mhMotion) window.mhMotion.enterBanner(elFeedbackBox);
    }

    function renderQuestion() {
      var item = deck[currentIndex];
      var total = deck.length;
      var savedSt = questionStates[currentIndex] || null;
      var isExam = quizMode === "exam";
      var isLockedTrain = Boolean(!isExam && savedSt && savedSt.answered);

      answered = isLockedTrain;
      selectedIndex = (isExam && savedSt && savedSt.answered) ? savedSt.chosenIdx : -1;
      isDoubt = (savedSt && savedSt.answered) ? Boolean(savedSt.isDoubt) : false;
      lastItemWasCorrect = isLockedTrain ? Boolean(savedSt.isRight) : false;
      elDoubtHint.textContent = "";
      updateDoubtUi();
      updateFlagUi();
      syncQnoteUi(item);
      elQnoteBox.classList.add("hidden");
      elBtnQnote.setAttribute("aria-expanded", "false");
      elBtnDoubt.disabled = isLockedTrain;

      elProgressSection.classList.toggle("hidden", isZen);
      elQuestionCard.classList.remove("hidden");
      elSummaryCard.classList.add("hidden");
      elKbdHint.classList.toggle("hidden", isZen);

      elProgressLabel.textContent = "Questão " + (currentIndex + 1) + " de " + total;
      var pctNow = Math.round(((currentIndex + 1) / total) * 100);
      if (elProgressPct) elProgressPct.textContent = pctNow + "%";
      elProgressFill.style.width = pctNow + "%";

      var examAnsweredCount = questionStates.filter(function (s) { return s && s.answered; }).length;
      elHeaderScore.textContent = isExam
        ? examAnsweredCount + "/" + total + " feitas"
        : score + " " + (score === 1 ? "acerto" : "acertos");

      elQuestionPrompt.textContent = item.prompt;
      elQuestionText.textContent = item.q;
      elFeedbackBox.classList.add("hidden");

      elOptionsContainer.innerHTML = "";
      var isBinary = item.options.length === 2;
      elOptionsContainer.className = isBinary ? "grid grid-cols-2 gap-3" : "space-y-2.5";

      if (elBtnPrevQ) elBtnPrevQ.classList.toggle("hidden", currentIndex === 0);
      if (elBtnSkipQ) elBtnSkipQ.classList.toggle("hidden", !isExam || currentIndex >= total - 1);
      if (elBtnFinishExam) {
        elBtnFinishExam.classList.toggle("hidden", !isExam);
        elBtnFinishExam.textContent = "Finalizar prova (" + examAnsweredCount + "/" + total + ")";
      }
      if (elBtnSubmitAnswer) {
        elBtnSubmitAnswer.classList.toggle("hidden", isBinary || isLockedTrain);
        elBtnSubmitAnswer.disabled = selectedIndex === -1;
      }

      item.options.forEach(function (optText, idx) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = isBinary
          ? "px-4 py-3 rounded-xl border text-sm font-semibold transition-colors duration-200 flex items-center justify-center gap-2 bg-[var(--background)] border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)]"
          : "w-full px-4 py-3 rounded-xl border text-sm text-left font-medium transition-colors duration-200 flex items-start gap-3 bg-[var(--background)] border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)]";

        if (isBinary) {
          var ico = idx === 0 ? svgIcon("check", 16) : svgIcon("x", 16);
          btn.innerHTML = ico + "<span>" + optText + '</span><span class="hidden sm:inline text-xs font-normal text-[var(--muted-foreground)]">(' + (idx + 1) + ")</span>";
        } else {
          btn.innerHTML = '<span class="shrink-0 w-6 h-6 rounded-md bg-[var(--card)] border border-[var(--border)] flex items-center justify-center text-xs font-semibold tabular-nums">' + LETTERS[idx] + '</span><span class="flex-1 pt-0.5">' + optText + "</span>";
          btn.title = "1 clique seleciona · 2 cliques (ou botão direito) risca";
          btn.addEventListener("contextmenu", function (ev) {
            ev.preventDefault();
            if (answered) return;
            toggleEliminateBtn(btn, idx);
          });
        }

        if (isLockedTrain) {
          btn.disabled = true;
          if (idx === item.correct) {
            btn.style.backgroundColor = "color-mix(in srgb, var(--success) 12%, var(--card))";
            btn.style.borderColor = "var(--success)";
            btn.style.color = "var(--success)";
          } else if (idx === savedSt.chosenIdx && !savedSt.isRight) {
            btn.style.backgroundColor = "color-mix(in srgb, var(--error) 12%, var(--card))";
            btn.style.borderColor = "var(--error)";
            btn.style.color = "var(--error)";
          } else {
            btn.style.opacity = "0.5";
          }
        } else if (isExam && selectedIndex === idx) {
          btn.style.borderColor = "var(--primary)";
          btn.style.backgroundColor = "color-mix(in srgb, var(--primary) 10%, var(--background))";
        }

        btn.addEventListener("click", function (ev) {
          if (ev.shiftKey && !isBinary && !answered) {
            toggleEliminateBtn(btn, idx);
            return;
          }
          interactOption(idx);
        });
        elOptionsContainer.appendChild(btn);
      });

      if (isLockedTrain) {
        paintFeedbackBanner(item, savedSt.isRight, savedSt.isDoubt);
      }

      elBtnNextLabel.textContent = currentIndex === total - 1 ? "Ver resultado" : "Próxima";
      if (window.mhMotion) {
        window.mhMotion.enterQuestion(elQuestionCard);
        window.mhMotion.stagger(elOptionsContainer.children, { y: 12, scale: 0.94, step: 0.03 });
      }
      if (isQnavOpen) renderQnav();
      questionAccumMs = 0;
      questionStartMs = Date.now();
    }

    function handleAnswer(chosenIdx) {
      if (answered) return;
      var item = deck[currentIndex];
      if (chosenIdx < 0 || chosenIdx >= item.options.length) return;
      var qSec = Math.max(0.1, (questionAccumMs + (Date.now() - questionStartMs)) / 1000);
      var isRight = chosenIdx === item.correct;

      if (quizMode === "exam") {
        var prevSec = (questionStates[currentIndex] && questionStates[currentIndex].sec) || 0;
        questionStates[currentIndex] = {
          chosenIdx: chosenIdx,
          isDoubt: isDoubt,
          sec: prevSec + qSec,
          answered: true,
          isRight: isRight
        };
        var examDone = questionStates.filter(function (s) { return s && s.answered; }).length;
        elHeaderScore.textContent = examDone + "/" + deck.length + " feitas";
        if (elBtnFinishExam) elBtnFinishExam.textContent = "Finalizar prova (" + examDone + "/" + deck.length + ")";
        if (currentIndex < deck.length - 1) {
          currentIndex += 1;
          renderQuestion();
        } else {
          renderQuestion();
        }
        return;
      }

      answered = true;
      elBtnDoubt.disabled = true;
      if (elBtnSubmitAnswer) elBtnSubmitAnswer.classList.add("hidden");

      var buttons = elOptionsContainer.querySelectorAll("button");
      buttons.forEach(function (btn, idx) {
        btn.disabled = true;
        btn.style.textDecoration = "";
        if (idx === item.correct) {
          btn.style.backgroundColor = "color-mix(in srgb, var(--success) 12%, var(--card))";
          btn.style.borderColor = "var(--success)";
          btn.style.color = "var(--success)";
        } else if (idx === chosenIdx && !isRight) {
          btn.style.backgroundColor = "color-mix(in srgb, var(--error) 12%, var(--card))";
          btn.style.borderColor = "var(--error)";
          btn.style.color = "var(--error)";
        } else {
          btn.style.opacity = "0.5";
        }
      });

      questionStates[currentIndex] = {
        chosenIdx: chosenIdx,
        isDoubt: isDoubt,
        sec: qSec,
        answered: true,
        isRight: isRight
      };

      lastItemWasCorrect = isRight;
      if (isRight) {
        score += 1;
        currentStreak += 1;
        if (currentStreak > bestStreak) bestStreak = currentStreak;
        if (isDoubt) {
          guessesCount += 1;
          mistakes.push(Object.assign({}, item, { issueKind: "chute" }));
          if (!isPracticeOnly && window.mhEstudosRecordIssue) window.mhEstudosRecordIssue(item, "chute", document.title);
          if (!isPracticeOnly && window.mhEstudosRecordQuestionStatus) window.mhEstudosRecordQuestionStatus(item.q, "chute");
        } else {
          if (!isPracticeOnly && window.mhEstudosRecordMasteryHit) window.mhEstudosRecordMasteryHit(item.q);
          if (!isPracticeOnly && window.mhEstudosRecordQuestionStatus) window.mhEstudosRecordQuestionStatus(item.q, "sure");
        }
      } else {
        currentStreak = 0;
        mistakes.push(Object.assign({}, item, { issueKind: "erro" }));
        if (!isPracticeOnly && window.mhEstudosRecordIssue) window.mhEstudosRecordIssue(item, "erro", document.title);
        if (!isPracticeOnly && window.mhEstudosRecordQuestionStatus) window.mhEstudosRecordQuestionStatus(item.q, "erro");
      }

      resultsLog.push({ cat: item.cat, isRight: isRight, isDoubt: isDoubt, sec: qSec });
      if (window.mhEstudosRecordDailyHit) window.mhEstudosRecordDailyHit(1);
      saveDraftProgress(currentIndex + 1);
      elHeaderScore.textContent = score + " " + (score === 1 ? "acerto" : "acertos");
      if (elStreakPill) {
        if (currentStreak >= 2) {
          elStreakPill.textContent = currentStreak + " seguidas";
          elStreakPill.classList.remove("hidden");
        } else {
          elStreakPill.classList.add("hidden");
        }
      }
      if (isQnavOpen) renderQnav();

      paintFeedbackBanner(item, isRight, isDoubt);
      if (window.mhMotion) {
        if (buttons[chosenIdx]) window.mhMotion.pop(buttons[chosenIdx], "option");
        if (isRight) {
          window.mhMotion.pop(elHeaderScore, "streak");
          if (elStreakPill && currentStreak >= 2) window.mhMotion.pop(elStreakPill, "streak");
          if (!isDoubt) window.mhMotion.pop(elFeedbackBox, "success");
          if (currentStreak > 0 && currentStreak % 5 === 0) window.mhMotion.celebrate(elStreakPill && !elStreakPill.classList.contains("hidden") ? elStreakPill : elHeaderScore, false);
        } else {
          window.mhMotion.pop(elFeedbackBox, "shake");
        }
      }
    }

    function finishExam() {
      score = 0;
      guessesCount = 0;
      mistakes = [];
      resultsLog = [];
      currentStreak = 0;
      bestStreak = 0;
      for (var i = 0; i < deck.length; i++) {
        var it = deck[i];
        var st = questionStates[i];
        if (st && st.answered) {
          if (window.mhEstudosRecordDailyHit) window.mhEstudosRecordDailyHit(1);
          if (st.isRight) {
            score += 1;
            currentStreak += 1;
            if (currentStreak > bestStreak) bestStreak = currentStreak;
            if (st.isDoubt) {
              guessesCount += 1;
              mistakes.push(Object.assign({}, it, { issueKind: "chute" }));
              if (!isPracticeOnly && window.mhEstudosRecordIssue) window.mhEstudosRecordIssue(it, "chute", document.title);
              if (!isPracticeOnly && window.mhEstudosRecordQuestionStatus) window.mhEstudosRecordQuestionStatus(it.q, "chute");
            } else {
              if (!isPracticeOnly && window.mhEstudosRecordMasteryHit) window.mhEstudosRecordMasteryHit(it.q);
              if (!isPracticeOnly && window.mhEstudosRecordQuestionStatus) window.mhEstudosRecordQuestionStatus(it.q, "sure");
            }
          } else {
            currentStreak = 0;
            mistakes.push(Object.assign({}, it, { issueKind: "erro" }));
            if (!isPracticeOnly && window.mhEstudosRecordIssue) window.mhEstudosRecordIssue(it, "erro", document.title);
            if (!isPracticeOnly && window.mhEstudosRecordQuestionStatus) window.mhEstudosRecordQuestionStatus(it.q, "erro");
          }
          resultsLog.push({ cat: it.cat, isRight: st.isRight, isDoubt: st.isDoubt, sec: st.sec || 1 });
        } else {
          currentStreak = 0;
          mistakes.push(Object.assign({}, it, { issueKind: "erro" }));
          resultsLog.push({ cat: it.cat, isRight: false, isDoubt: false, sec: 1 });
        }
      }
      showSummary();
    }

    function showSummary() {
      stopTimer();
      if (isZen) toggleZen();
      if (isFullRun && !cfg.disableProgress && window.mhEstudosClearProgress) {
        window.mhEstudosClearProgress();
      }

      var total = deck.length;
      var pct = Math.round((score / total) * 100);
      var avg = elapsedSeconds / total;

      elProgressSection.classList.add("hidden");
      elQnavPanel.classList.add("hidden");
      isQnavOpen = false;
      elQuestionCard.classList.add("hidden");
      elKbdHint.classList.add("hidden");
      elSummaryCard.classList.remove("hidden");

      var sureRight = Math.max(0, score - guessesCount);
      var realPct = Math.round((sureRight / total) * 100);
      var shouldSave = isFullRun && !isPracticeOnly;
      var prevStats = (shouldSave && window.mhEstudosSaveResult)
        ? window.mhEstudosSaveResult(score, total, pct, formatTime(elapsedSeconds), realPct, avg)
        : null;

      elSummaryBadge.textContent = guessesCount > 0
        ? score + "/" + total + " (" + pct + "% bruto · " + realPct + "% real)"
        : score + "/" + total + " (" + pct + "%)";

      var tone = realPct >= 85 ? "var(--success)" : realPct >= 70 ? "var(--warning)" : "var(--error)";
      elSummaryBadge.style.backgroundColor = "color-mix(in srgb, " + tone + " 12%, var(--card))";
      elSummaryBadge.style.borderColor = "color-mix(in srgb, " + tone + " 40%, var(--border))";
      elSummaryBadge.style.color = tone;

      var deltaText = "";
      if (prevStats && prevStats.prevRealPct !== null) {
        var diffPct = realPct - prevStats.prevRealPct;
        var signPct = diffPct >= 0 ? "+" + diffPct + "%" : diffPct + "%";
        var speedPart = "";
        if (typeof prevStats.prevAvgSec === "number") {
          var diffSec = avg - prevStats.prevAvgSec;
          var absSec = Math.abs(diffSec).toFixed(1).replace(".", ",");
          speedPart = " · " + (diffSec <= 0 ? "−" : "+") + absSec + "s/q";
        }
        deltaText = "vs. última (" + (prevStats.prevDate || "anterior") + "): " + signPct + " real (" + prevStats.prevRealPct + "% → " + realPct + "%)" + speedPart;
        elStatDelta.textContent = deltaText;
        elStatDelta.classList.remove("hidden");
      } else if (isPracticeOnly) {
        elStatDelta.textContent = "Revisão livre — histórico anterior preservado";
        elStatDelta.classList.remove("hidden");
      } else {
        elStatDelta.classList.add("hidden");
      }

      elStatAcc.textContent = realPct + "%";
      elStatAccSub.textContent = guessesCount > 0
        ? "Bruto: " + pct + "% (" + score + "/" + total + ") · " + guessesCount + " " + (guessesCount === 1 ? "chute" : "chutes")
        : score + " acertos · " + (total - score) + " erros";
      elStatTime.textContent = formatTime(elapsedSeconds);
      elStatAvg.textContent = fmtSec(avg) + "/questão";
      elStatStreak.textContent = String(bestStreak);

      var times = resultsLog.map(function (r) { return r.sec; });
      var fastest = times.length ? Math.min.apply(null, times) : 0;
      var slowest = times.length ? Math.max.apply(null, times) : 0;
      elStatFastest.textContent = fmtSec(fastest);
      elStatSlowest.textContent = "mais lenta: " + fmtSec(slowest);

      var sureTimes = resultsLog.filter(function (r) { return r.isRight && !r.isDoubt; }).map(function (r) { return r.sec; });
      var guessTimes = resultsLog.filter(function (r) { return r.isRight && r.isDoubt; }).map(function (r) { return r.sec; });
      var wrongTimes = resultsLog.filter(function (r) { return !r.isRight; }).map(function (r) { return r.sec; });
      var avgSure = sureTimes.length ? fmtSec(sureTimes.reduce(function (a, b) { return a + b; }, 0) / sureTimes.length) : "—";
      var avgGuess = guessTimes.length ? fmtSec(guessTimes.reduce(function (a, b) { return a + b; }, 0) / guessTimes.length) : "—";
      var avgWrong = wrongTimes.length ? fmtSec(wrongTimes.reduce(function (a, b) { return a + b; }, 0) / wrongTimes.length) : "—";
      elStatPace.textContent = "Seguros: " + avgSure + " · Chutes: " + avgGuess + " · Erros: " + avgWrong;

      var catMap = {};
      resultsLog.forEach(function (r) {
        if (!catMap[r.cat]) catMap[r.cat] = { total: 0, right: 0, sure: 0, chutes: 0, sumSec: 0 };
        catMap[r.cat].total += 1;
        catMap[r.cat].sumSec += r.sec;
        if (r.isRight) {
          catMap[r.cat].right += 1;
          if (r.isDoubt) catMap[r.cat].chutes += 1;
          else catMap[r.cat].sure += 1;
        }
      });
      var catEntries = Object.entries(catMap).sort(function (a, b) { return (a[1].sure / a[1].total) - (b[1].sure / b[1].total); });
      elStatCategories.innerHTML = "";
      catEntries.forEach(function (entry) {
        var name = entry[0], data = entry[1];
        var rPct = Math.round((data.sure / data.total) * 100);
        var bPct = Math.round((data.right / data.total) * 100);
        var avgCatSec = fmtSec(data.sumSec / data.total);
        var cTone = rPct >= 85 ? "var(--success)" : rPct >= 70 ? "var(--warning)" : "var(--error)";
        var verdict = rPct >= 85 ? "Pronto pro Tec" : rPct >= 70 ? "Aparar arestas" : "Reforçar aqui";
        var rightMeta = data.chutes > 0
          ? data.sure + "/" + data.total + " real (" + bPct + "% bruto) · " + data.chutes + " " + (data.chutes === 1 ? "chute" : "chutes") + " · " + avgCatSec + "/q"
          : data.sure + "/" + data.total + " (" + rPct + "%) · " + avgCatSec + "/q";
        var row = document.createElement("div");
        row.className = "p-3 rounded-xl bg-[var(--background)] space-y-1.5";
        row.innerHTML =
          '<div class="flex flex-wrap items-center justify-between gap-2 text-xs">' +
            '<div class="flex items-center gap-2 min-w-0">' +
              '<span class="font-medium text-[var(--foreground)]">' + name + '</span>' +
              '<span class="px-1.5 py-0.5 rounded font-semibold" style="color: ' + cTone + '; background-color: color-mix(in srgb, ' + cTone + ' 14%, var(--card));">' + verdict + '</span>' +
            '</div>' +
            '<span class="tabular-nums font-semibold" style="color: ' + cTone + '">' + rightMeta + '</span>' +
          '</div>' +
          '<div class="w-full h-1.5 rounded-full bg-[var(--card)] overflow-hidden">' +
            '<div data-bar-fill class="h-full rounded-full" style="width: ' + rPct + '%; background-color: ' + cTone + ';"></div>' +
          '</div>';
        elStatCategories.appendChild(row);
      });

      if (mistakes.length === 0) {
        elSummarySubtitle.textContent = allDoneText;
        elMistakesWrap.classList.add("hidden");
        elBtnRetryWrong.classList.add("hidden");
      } else {
        elSummarySubtitle.textContent = "Você teve " + mistakes.length + " " + (mistakes.length === 1 ? "ponto" : "pontos") + " para revisar (erros ou chutes). Confira abaixo:";
        elMistakesWrap.classList.remove("hidden");
        elBtnRetryWrong.classList.remove("hidden");
        elMistakesList.innerHTML = "";

        mistakes.forEach(function (m) {
          var li = document.createElement("li");
          li.className = "p-3.5 rounded-xl bg-[var(--background)] border border-[var(--border)] space-y-1.5";
          var isBin = m.options.length === 2;
          var gab = isBin ? m.options[m.correct] : LETTERS[m.correct] + ") " + m.options[m.correct];

          var header = document.createElement("div");
          header.className = "flex items-center justify-between gap-2 text-xs";
          var catSpan = document.createElement("span");
          catSpan.className = "text-[var(--muted-foreground)]";
          catSpan.textContent = m.cat;
          var badge = document.createElement("span");
          badge.className = "font-semibold";
          badge.style.color = m.issueKind === "chute" ? "var(--warning)" : (m.correct === 0 || !isBin ? "var(--success)" : "var(--error)");
          var kLbl = m.issueKind === "chute" ? "Chute · " : "";
          badge.textContent = kLbl + "Gabarito: " + gab;
          header.appendChild(catSpan);
          header.appendChild(badge);

          var qText = document.createElement("p");
          qText.className = "text-sm font-medium text-[var(--foreground)]";
          qText.textContent = m.q;

          var stepsUl = document.createElement("ul");
          stepsUl.className = "space-y-0.5 text-xs leading-relaxed text-[var(--muted-foreground)]";
          m.whySteps.forEach(function (s) {
            var sli = document.createElement("li");
            sli.textContent = m.whySteps.length > 1 ? "• " + s : s;
            stepsUl.appendChild(sli);
          });

          li.appendChild(header);
          li.appendChild(qText);
          li.appendChild(stepsUl);
          elMistakesList.appendChild(li);
        });
      }

      var lines = [
        "Resultado — " + document.title,
        "Placar bruto: " + score + "/" + total + " (" + pct + "%) | Domínio real: " + sureRight + "/" + total + " (" + realPct + "%) | Tempo: " + formatTime(elapsedSeconds) + " (" + fmtSec(avg) + "/questão)" + (deltaText ? "\n" + deltaText : ""),
        "Maior sequência: " + bestStreak + " | Chutes marcados: " + guessesCount + " | Mais rápida: " + fmtSec(fastest) + " | Mais lenta: " + fmtSec(slowest),
        "Ritmo: Seguros " + avgSure + " · Chutes " + avgGuess + " · Erros " + avgWrong,
        "",
        "Raio-X por tema:"
      ];
      catEntries.forEach(function (entry) {
        var name = entry[0], data = entry[1];
        var rPct = Math.round((data.sure / data.total) * 100);
        var avgCatSec = fmtSec(data.sumSec / data.total);
        var verdict = rPct >= 85 ? "Pronto pro Tec" : rPct >= 70 ? "Aparar arestas" : "Reforçar aqui";
        var chuteNote = data.chutes > 0 ? " · " + data.chutes + " chutes" : "";
        lines.push("- " + name + ": " + data.sure + "/" + data.total + " real (" + rPct + "%)" + chuteNote + " · " + avgCatSec + "/q [" + verdict + "]");
      });
      if (mistakes.length > 0) {
        lines.push("", "Erros e chutes (" + mistakes.length + "):");
        mistakes.forEach(function (m, idx) {
          var isBin = m.options.length === 2;
          var gab = isBin ? m.options[m.correct] : LETTERS[m.correct] + ") " + m.options[m.correct];
          var kTag = m.issueKind === "chute" ? "CHUTE" : "ERRO";
          lines.push((idx + 1) + ". [" + kTag + " · " + m.cat + "] " + m.q + " (Gabarito: " + gab + ")");
        });
      }
      lastReportText = lines.join("\n");
      if (window.mhMotion) {
        window.mhMotion.stagger(elSummaryCard.children, { y: 22, scale: 0.94, step: 0.045 });
        window.mhMotion.stagger(elStatCategories.children, { y: 16, scale: 0.95, step: 0.035 });
        window.mhMotion.stagger(elMistakesList.children, { y: 16, scale: 0.95, step: 0.03 });
        if (realPct > 0) window.mhMotion.countUp(elStatAcc, realPct, { suffix: "%" });
        if (bestStreak > 0) window.mhMotion.countUp(elStatStreak, bestStreak);
        window.mhMotion.fillBars(elStatCategories.querySelectorAll("[data-bar-fill]"));
        if (realPct >= 70) window.mhMotion.celebrate(elSummaryBadge, realPct >= 85);
      }
      elBtnCopyLabel.textContent = "Copiar métricas";
      elIconCopy.innerHTML = svgIcon("copy", 14);

      if (window.mhEstudosSaveSummary && isFullRun && !isPracticeOnly) {
        window.mhEstudosSaveSummary({
          badgeText: elSummaryBadge.textContent,
          realPct: realPct,
          pct: pct,
          score: score,
          total: total,
          guessesCount: guessesCount,
          timeStr: formatTime(elapsedSeconds),
          avgStr: fmtSec(avg),
          bestStreak: bestStreak,
          fastestStr: fmtSec(fastest),
          slowestStr: fmtSec(slowest),
          paceText: elStatPace.textContent,
          categories: catEntries.map(function (entry) {
            var name = entry[0], d = entry[1];
            var rPct = Math.round((d.sure / d.total) * 100);
            var bPct = Math.round((d.right / d.total) * 100);
            return { name: name, sure: d.sure, total: d.total, right: d.right, chutes: d.chutes, rPct: rPct, bPct: bPct, avgCatSec: fmtSec(d.sumSec / d.total), verdict: rPct >= 85 ? "Pronto pro Tec" : rPct >= 70 ? "Aparar arestas" : "Reforçar aqui" };
          }),
          mistakes: mistakes.map(function (m) {
            var isBin = m.options.length === 2;
            var gab = isBin ? m.options[m.correct] : LETTERS[m.correct] + ") " + m.options[m.correct];
            return { cat: m.cat, q: m.q, labelGab: gab, issueKind: m.issueKind || "erro", steps: m.whySteps };
          }),
          reportText: lastReportText
        });
      } else if (window.mhEstudosSaveReport && !isPracticeOnly) {
        window.mhEstudosSaveReport(lastReportText);
      }
    }

    function prevStep() {
      if (currentIndex > 0) {
        currentIndex -= 1;
        renderQuestion();
      }
    }

    function nextStep() {
      if (!answered) return;
      if (currentIndex < deck.length - 1) {
        currentIndex += 1;
        renderQuestion();
      } else {
        showSummary();
      }
    }

    function saveDraftProgress(nextIdx) {
      if (!isFullRun || isPracticeOnly || cfg.disableProgress || !window.mhEstudosSaveProgress) return;
      if (nextIdx <= 0 || nextIdx >= deck.length) {
        if (window.mhEstudosClearProgress) window.mhEstudosClearProgress();
        return;
      }
      window.mhEstudosSaveProgress({
        currentIndex: nextIdx,
        total: deck.length,
        score: score,
        guessesCount: guessesCount,
        elapsedSeconds: elapsedSeconds,
        quizMode: quizMode,
        flaggedMap: flaggedMap,
        currentStreak: currentStreak,
        bestStreak: bestStreak,
        resultsLog: resultsLog,
        deckOrder: deck.map(function (it) { return BANK.indexOf(it); }),
        mistakeEntries: mistakes.map(function (m) {
          var idx = BANK.findIndex(function (b) { return b.q === m.q; });
          return { idx: idx, issueKind: m.issueKind || "erro" };
        }).filter(function (e) { return e.idx >= 0; })
      });
    }

    function tryRestoreProgress() {
      if (cfg.disableProgress || !window.mhEstudosLoadProgress) return false;
      var saved = window.mhEstudosLoadProgress();
      if (!saved || typeof saved.currentIndex !== "number" || saved.currentIndex <= 0 || saved.currentIndex >= BANK.length) return false;
      if (!Array.isArray(saved.deckOrder) || saved.deckOrder.length !== BANK.length) return false;
      var restoredDeck = [];
      for (var i = 0; i < saved.deckOrder.length; i++) {
        var bItem = BANK[saved.deckOrder[i]];
        if (!bItem) return false;
        restoredDeck.push(bItem);
      }
      isFullRun = true;
      isPaused = false;
      elPausedCard.classList.add("hidden");
      elIconPause.innerHTML = svgIcon("pause", 14);
      elBtnPause.style.borderColor = "";
      elBtnPause.style.color = "";
      deck = restoredDeck;
      questionStates = new Array(deck.length);
      flaggedMap = (saved.flaggedMap && typeof saved.flaggedMap === "object") ? saved.flaggedMap : {};
      currentIndex = saved.currentIndex;
      score = Number(saved.score || 0);
      guessesCount = Number(saved.guessesCount || 0);
      quizMode = saved.quizMode === "exam" ? "exam" : "train";
      currentStreak = Number(saved.currentStreak || 0);
      bestStreak = Number(saved.bestStreak || 0);
      resultsLog = Array.isArray(saved.resultsLog) ? saved.resultsLog : [];
      mistakes = Array.isArray(saved.mistakeEntries)
        ? saved.mistakeEntries.map(function (me) {
            return BANK[me.idx] ? Object.assign({}, BANK[me.idx], { issueKind: me.issueKind || "erro" }) : null;
          }).filter(Boolean)
        : [];
      updateModeUi();
      elHeaderScore.textContent = quizMode === "exam"
        ? resultsLog.length + "/" + deck.length + " feitas"
        : score + " " + (score === 1 ? "acerto" : "acertos");
      startTimer(Number(saved.elapsedSeconds || 0));
      renderQuestion();
      return true;
    }

    function startQuiz(items, shouldShuffle, fullRun) {
      isFullRun = fullRun !== false;
      if (isFullRun && !cfg.disableProgress && window.mhEstudosClearProgress) {
        window.mhEstudosClearProgress();
      }
      isPaused = false;
      elPausedCard.classList.add("hidden");
      elIconPause.innerHTML = svgIcon("pause", 14);
      elBtnPause.style.borderColor = "";
      elBtnPause.style.color = "";
      deck = shouldShuffle ? shuffleArray(items) : items.slice();
      questionStates = new Array(deck.length);
      flaggedMap = {};
      isQnavOpen = false;
      elQnavPanel.classList.add("hidden");
      currentIndex = 0;
      score = 0;
      mistakes = [];
      guessesCount = 0;
      updateModeUi();
      resultsLog = [];
      currentStreak = 0;
      bestStreak = 0;
      startTimer();
      renderQuestion();
    }

    function toggleDoubt() {
      if (!elSummaryCard.classList.contains("hidden")) return;
      if (!answered) {
        isDoubt = !isDoubt;
        updateDoubtUi();
      } else if (quizMode === "train" && lastItemWasCorrect && !isDoubt) {
        isDoubt = true;
        guessesCount += 1;
        var item = deck[currentIndex];
        mistakes.push(Object.assign({}, item, { issueKind: "chute" }));
        if (resultsLog.length > 0) resultsLog[resultsLog.length - 1].isDoubt = true;
        if (window.mhEstudosRecordIssue) window.mhEstudosRecordIssue(item, "chute", document.title);
        updateDoubtUi();
        elDoubtHint.textContent = "Marcada como chute e salva no Caderno.";
      }
    }

    elBtnDoubt.addEventListener("click", toggleDoubt);
    elBtnFlagQ.addEventListener("click", toggleFlagCurrent);
    elBtnQnav.addEventListener("click", toggleQnavPanel);
    elBtnQnavClose.addEventListener("click", function () {
      isQnavOpen = false;
      elQnavPanel.classList.add("hidden");
      elBtnQnav.setAttribute("aria-expanded", "false");
      elBtnQnav.style.borderColor = "";
      elBtnQnav.style.color = "";
    });
    elBtnQnavFlagged.addEventListener("click", function () {
      isQnavFlaggedOnly = !isQnavFlaggedOnly;
      renderQnav();
    });
    elBtnQnote.addEventListener("click", function () { toggleQnoteBox(); });
    elQnoteInput.addEventListener("input", function () {
      var item = deck[currentIndex];
      if (!item || !window.mhEstudosSaveQuestionNote) return;
      window.mhEstudosSaveQuestionNote(item.q, elQnoteInput.value);
      var hasNote = elQnoteInput.value.trim().length > 0;
      elBtnQnoteLabel.textContent = hasNote ? "Nota •" : "Nota";
      elBtnQnote.style.borderColor = hasNote ? "var(--primary)" : "";
      elBtnQnote.style.color = hasNote ? "var(--primary)" : "";
      elQnoteSavedMsg.textContent = "Salva";
    });
    elBtnClearFilter.addEventListener("click", function () {
      activeFilterMode = "";
      elFilterBanner.classList.add("hidden");
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", window.location.pathname);
      }
      startQuiz(BANK, shouldShuffleInit, true);
    });
    if (elBtnPrevQ) elBtnPrevQ.addEventListener("click", prevStep);
    if (elBtnSkipQ) elBtnSkipQ.addEventListener("click", function () {
      if (currentIndex < deck.length - 1) {
        currentIndex += 1;
        renderQuestion();
      }
    });
    if (elBtnFinishExam) elBtnFinishExam.addEventListener("click", finishExam);
    if (elBtnSubmitAnswer) elBtnSubmitAnswer.addEventListener("click", function () {
      if (!answered && selectedIndex !== -1) handleAnswer(selectedIndex);
    });
    elBtnModeTrain.addEventListener("click", function () { if (quizMode !== "train") { quizMode = "train"; startQuiz(BANK, shouldShuffleInit, true); } });
    elBtnModeExam.addEventListener("click", function () { if (quizMode !== "exam") { quizMode = "exam"; startQuiz(BANK, true, true); } });
    elBtnNext.addEventListener("click", nextStep);
    elBtnShuffle.addEventListener("click", function () { startQuiz(BANK, true, true); });
    elBtnPause.addEventListener("click", togglePause);
    elBtnZen.addEventListener("click", toggleZen);
    elBtnPractice.addEventListener("click", togglePractice);
    if (elBtnTheme) {
      elBtnTheme.addEventListener("click", function () {
        if (window.mhMotion && window.mhMotion.toggleTheme) {
          window.mhMotion.toggleTheme(elBtnTheme, syncBateriaThemeIcon);
          return;
        }
        var dark = document.documentElement.getAttribute("data-theme") === "dark";
        var next = dark ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem("mh-estudos-theme", next);
        syncBateriaThemeIcon();
      });
    }
    var elBtnMore = document.getElementById("btn-bateria-more");
    var elMoreMenu = document.getElementById("bateria-more-menu");
    if (elBtnMore && elMoreMenu) {
      elBtnMore.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var open = elMoreMenu.classList.toggle("hidden");
        elBtnMore.setAttribute("aria-expanded", open ? "false" : "true");
      });
      document.addEventListener("click", function (ev) {
        if (!elMoreMenu.classList.contains("hidden") && !elMoreMenu.contains(ev.target) && ev.target !== elBtnMore) {
          elMoreMenu.classList.add("hidden");
          elBtnMore.setAttribute("aria-expanded", "false");
        }
      });
      var mZen = document.getElementById("more-zen");
      var mPrac = document.getElementById("more-practice");
      var mShuf = document.getElementById("more-shuffle");
      if (mZen) mZen.addEventListener("click", function () { elMoreMenu.classList.add("hidden"); toggleZen(); mZen.textContent = isZen ? "Sair do Modo Zen" : "Modo Zen"; });
      if (mPrac) mPrac.addEventListener("click", function () { elMoreMenu.classList.add("hidden"); togglePractice(); mPrac.textContent = isPracticeOnly ? "Salvar progresso (ativo: off)" : "Sem salvar progresso"; });
      if (mShuf) mShuf.addEventListener("click", function () { elMoreMenu.classList.add("hidden"); startQuiz(BANK, true, true); });
    }
    elBtnResume.addEventListener("click", function () { setPaused(false); });
    elBtnRestartAll.addEventListener("click", function () { startQuiz(BANK, shouldShuffleInit, true); });
    elBtnRetryWrong.addEventListener("click", function () { startQuiz(mistakes, false, false); });
    elBtnCopyMetrics.addEventListener("click", async function () {
      if (!lastReportText) return;
      try {
        await navigator.clipboard.writeText(lastReportText);
      } catch (err) {
        var ta = document.createElement("textarea");
        ta.value = lastReportText;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      elBtnCopyLabel.textContent = "Copiado";
      elIconCopy.innerHTML = svgIcon("check", 14);
      setTimeout(function () {
        elBtnCopyLabel.textContent = "Copiar métricas";
        elIconCopy.innerHTML = svgIcon("copy", 14);
      }, 2000);
    });

    document.addEventListener("keydown", function (e) {
      if (!elSummaryCard.classList.contains("hidden")) return;
      var tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        if (e.key === "Escape") document.activeElement.blur();
        return;
      }
      var k = e.key.toLowerCase();
      var numMap = { "1": 0, "2": 1, "3": 2, "4": 3, "5": 4 };
      var letMap = { "a": 0, "b": 1, "c": 2, "d": 3, "e": 4 };
      var isBin = deck[currentIndex] && deck[currentIndex].options.length === 2;

      if (!answered && k in numMap) {
        interactOption(numMap[k]);
      } else if (!answered && isBin && (k === "c" || k === "e")) {
        handleAnswer(k === "c" ? 0 : 1);
      } else if (!answered && !isBin && k in letMap) {
        interactOption(letMap[k]);
      } else if (!answered && !isBin && (e.key === "Enter" || e.key === " ") && selectedIndex !== -1 && !isPaused) {
        e.preventDefault();
        handleAnswer(selectedIndex);
      } else if (k === "0" || k === "?") {
        toggleDoubt();
      } else if (k === "m") {
        toggleFlagCurrent();
      } else if (k === "g") {
        toggleQnavPanel();
      } else if (k === "n") {
        e.preventDefault();
        toggleQnoteBox();
      } else if (k === "p") {
        togglePause();
      } else if (k === "z") {
        toggleZen();
      } else if ((e.key === "Enter" || e.key === " " || e.key === "ArrowRight") && answered && !isPaused) {
        e.preventDefault();
        nextStep();
      }
    });

    function getFilteredInitialItems(mode) {
      if (!mode) return null;
      var statusMap = window.mhEstudosGetBatteryQuestionStatus ? window.mhEstudosGetBatteryQuestionStatus() : {};
      if (mode === "errors") {
        var issueSet = {};
        if (window.mhEstudosGetIssues) {
          window.mhEstudosGetIssues().forEach(function (it) { issueSet[it.q] = true; });
        }
        return BANK.filter(function (b) {
          var st = statusMap[b.q];
          return st === "erro" || st === "chute" || (!st && issueSet[b.q]);
        });
      }
      if (mode === "unseen") {
        return BANK.filter(function (b) { return !statusMap[b.q]; });
      }
      return null;
    }

    var urlFilter = "";
    try {
      urlFilter = new URLSearchParams(window.location.search).get("filter") || "";
    } catch (e) {}
    var initialFiltered = getFilteredInitialItems(urlFilter);
    if (initialFiltered && initialFiltered.length > 0) {
      activeFilterMode = urlFilter;
      elFilterBannerText.textContent = (urlFilter === "errors" ? "Filtro: Só erradas e chutes" : "Filtro: Só inéditas") + " (" + initialFiltered.length + " de " + BANK.length + ")";
      elFilterBanner.classList.remove("hidden");
      startQuiz(initialFiltered, shouldShuffleInit, false);
    } else if (!tryRestoreProgress()) {
      startQuiz(BANK, shouldShuffleInit, true);
    }
  };
})();
