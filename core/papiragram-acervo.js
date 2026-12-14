(function (root) {
  "use strict";

  root.mhCreatePapiragramFeed = function (pools, history, progress) {
    var total = progress.total;
    var extras = progress.extras;
    var last = progress.last;
    var lastQuestion = progress.lastQuestion;
    var questions = Array.from(new Map(pools.questions.map(function (item) {
      return [item.reviewId, item];
    })).values());
    var accessoryPools = [pools.tweets, pools.polls, pools.carousels, pools.photos]
      .filter(function (pool) { return pool.length; });
    var lastByPool = new Map();
    var scheduled = new Map();
    var queue = [];

    function refillQuestions() {
      queue = questions.map(function (item) {
        var entry = history[item.reviewId];
        var order = scheduled.get(item.reviewId);
        return {
          item: item,
          rank: order !== undefined ? 2 : (entry && entry[1] ? 1 : 0),
          seen: order !== undefined ? order : (entry ? entry[0] : 0),
          tie: Math.random()
        };
      }).sort(function (a, b) {
        return b.rank - a.rank || b.seen - a.seen || b.tie - a.tie;
      }).map(function (entry) { return entry.item; });
    }

    function nextQuestion() {
      if (!queue.length) refillQuestions();
      var item = queue.pop();
      if (queue.length && lastQuestion && item.reviewId === lastQuestion.reviewId) {
        var alternative = queue.pop();
        queue.push(item);
        item = alternative;
      }
      scheduled.set(item.reviewId, total);
      return item;
    }

    function nextAccessory() {
      var pool = accessoryPools[Math.floor(Math.random() * accessoryPools.length)];
      var previous = lastByPool.get(pool);
      var exclude = previous !== undefined && pool.length > 1;
      var index = Math.floor(Math.random() * (pool.length - Number(exclude)));
      if (exclude && index >= previous) index += 1;
      if (pool.length > 1 && last && pool[index] === last) index = (index + 1) % pool.length;
      lastByPool.set(pool, index);
      return pool[index];
    }

    return {
      next: function () {
        if (!questions.length) return null;
        var accessoryDue = total + 1 - 4 * (extras + 1);
        var canPickAccessory = accessoryPools.length && accessoryDue >= 0 && last && last.kind === "question";
        if (canPickAccessory && (accessoryDue >= 2 || Math.random() < 0.55)) {
          last = nextAccessory();
          extras += 1;
        } else {
          lastQuestion = nextQuestion();
          last = lastQuestion;
        }
        total += 1;
        return last;
      }
    };
  };
})(typeof window !== "undefined" ? window : globalThis);

    (function () {
      "use strict";

      var params = new URLSearchParams(window.location.search);
      var hasChallenge = params.get("desafio") === "1" || /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(params.get("card") || "");
      var fromAcervo = !window.PAPIRAGRAM_LOCAL_ONBOARDING && !hasChallenge && params.get("acervo") === "1";
      document.getElementById("papiragram-official").hidden = fromAcervo;
      document.getElementById("papiragram-acervo").hidden = !fromAcervo;
      if (!fromAcervo) return;

      var SAVED_STORAGE_KEY = "mh-estudos-papiragram-saved";
      var PG_META_KEY = "mh-estudos-papiragram-meta";
      var PG_DAILY_GOAL = 10;
      var SAVED_FILTER_KEY = "__SAVED__";

      var elFrame = document.getElementById("ig-frame");
      var elThemeSwitch = document.getElementById("theme-switch");
      var elStories = document.getElementById("ig-stories");
      var elTopbar = document.getElementById("ig-topbar");
      var elStage = document.getElementById("ig-stage");
      var elDeck = document.getElementById("ig-deck");
      var elComboBanner = document.getElementById("ig-combo-banner");
      var elAchBanner = document.getElementById("ig-ach-banner");
      var elPullZone = document.getElementById("ig-pull-zone");
      var elRouletteWheel = document.getElementById("ig-roulette-wheel");
      var elPullLabel = document.getElementById("ig-pull-label");
      var elDiceBtn = document.getElementById("btn-shuffle-dice");
      var elSessionPill = document.getElementById("btn-pg-profile");
      var elStreakNum = document.getElementById("pg-streak-num");
      var elTodayQuestions = document.getElementById("pg-today-questions");
      var elTodayCount = document.getElementById("pg-today-count");
      var elSheetBackdrop = document.getElementById("pg-sheet-backdrop");
      var elSheetBody = document.getElementById("pg-sheet-body");
      var elSheetClose = document.getElementById("btn-pg-sheet-close");

      var ICO_SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
      var ICO_MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
      var ICO_VERIFIED = '<svg class="ig-verified" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.4 2.1 3.1-.3.8 3 2.8 1.5-.8 3.1 1.7 2.7-2.2 2.3.1 3.1-3.1.8-1.6 2.8-3.1-.9-2.8 1.7-2.2-2.2-3.1.1-.8-3.1-2.8-1.6.9-3.1-1.7-2.8 2.2-2.2-.1-3.1 3.1-.8 1.5-2.8 3.1.8L12 2zm-1.2 13.7l5.3-5.3-1.4-1.4-3.9 3.9-1.9-1.9-1.4 1.4 3.3 3.3z"/></svg>';
      var ICO_HEART = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
      var ICO_HEART_BIG = '<svg width="86" height="86" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
      var ICO_COMMENT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>';
      var ICO_DICE = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1" fill="currentColor"/></svg>';
      var ICO_BOOKMARK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>';
      var ICO_REPOST = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>';
      var ICO_MINI_HEART = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
      var ICO_MINI_REPLY = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>';
      var ICO_X_BRAND = '<svg class="ig-tweet-x" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l16 16"/><path d="M20 4L4 20"/></svg>';
      var ICO_TROPHY = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>';
      var ICO_FLAME = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M14.2 2.1c.3 3.1 1.9 5 3.7 7.2 1.5 1.9 2.6 3.7 2.6 6.1a8.5 8.5 0 0 1-17 0c0-2.6 1.1-5 3.3-7.1-.2 2 .5 3.2 1.4 3.9.3-3.6 2.4-7 6-10.1Zm-2 10.4c-2.4 2-3.7 3.5-3.7 5.3a3.5 3.5 0 0 0 7 0c0-1.3-.6-2.5-1.5-3.5-.2 1.1-.7 1.9-1.4 2.3.2-1.7 0-2.8-.4-4.1Z"/></svg>';
      elSessionPill.insertAdjacentHTML("afterbegin", ICO_FLAME);

      var PHOTO_POSTS = [
        {
          kind: "photo",
          subject: "Motivação",
          topic: "Polícia Federal",
          handle: "@papiro.pf",
          initials: "PF",
          badge: "Formatura ANP · PF",
          image: "assets/reels/pf-formatura.jpg",
          captionTitle: "Um dia vai ser o seu nome no Diário Oficial.",
          captionText: "Cada 5 minutos na fila bem aproveitados encurtam a distância até a Academia Nacional de Polícia."
        },
        {
          kind: "photo",
          subject: "Motivação",
          topic: "Polícia Rodoviária Federal",
          handle: "@papiro.prf",
          initials: "PRF",
          badge: "Formatura UNIPRF · PRF",
          image: "assets/reels/prf-formatura.jpg",
          captionTitle: "Disciplina silenciosa hoje, distintivo no peito amanhã.",
          captionText: "Enquanto o algoritmo comum rouba seu foco, aqui cada deslize fixa uma regra nova."
        },
        {
          kind: "photo",
          subject: "Motivação",
          topic: "Academia de Polícia",
          handle: "@papiro.academia",
          initials: "AP",
          badge: "Alvorada · Academia",
          image: "assets/reels/academia-treino.jpg",
          captionTitle: "Ninguém vê o treino das 6h, só veem a posse depois.",
          captionText: "Constância diária constrói o resultado que parece sorte para quem olha de fora."
        },
        {
          kind: "photo",
          subject: "Motivação",
          topic: "Papiro de Madrugada",
          handle: "@papiro.foco",
          initials: "PM",
          badge: "Papiro · Madrugada",
          image: "assets/reels/mesa-papiro.jpg",
          captionTitle: "Café quente, edital aberto e 10 questões antes de sair.",
          captionText: "O concurso é vencido nos dias normais em que você escolheu revisar."
        }
      ];

      var MOTIVATIONAL_TWEETS = [
        {
          kind: "tweet",
          subject: "Motivação",
          topic: "Mentalidade",
          displayName: "Papiro Bizu",
          handle: "@papiro_bizu",
          text: "Você não precisa de mais 4 horas livres perfeitas. Precisa matar 10 questões na fila antes do almoço sem nem sentir peso.",
          sub: "Constância diária"
        },
        {
          kind: "tweet",
          subject: "Motivação",
          topic: "Estratégia",
          displayName: "Manual do Aprovado",
          handle: "@manual_aprovado",
          text: "Na prova, você não erra o que nunca viu. Você erra a pegadinha clássica que achou boba demais para revisar ontem.",
          sub: "Revisão ativa"
        },
        {
          kind: "tweet",
          subject: "Motivação",
          topic: "Foco PF/PRF",
          displayName: "Operação Edital",
          handle: "@operacao_edital",
          text: "Trocar 10 minutos de rolagem vazia por 10 deslizes no Papiragram equivale a mais de 300 questões revisadas no mês.",
          sub: "Papiragram"
        },
        {
          kind: "tweet",
          subject: "Motivação",
          topic: "Disciplina",
          displayName: "QAP Concursos",
          handle: "@qap_concursos",
          text: "Quem passa não é o gênio que estuda 12h numa segunda e some por duas semanas. É quem não quebra o ritmo nem na fila do banco.",
          sub: "Ritmo constante"
        },
        {
          kind: "tweet",
          subject: "Português",
          topic: "Crase",
          displayName: "Bizu de Português",
          handle: "@bizu_portugues",
          text: "Viu verbo depois de 'a' (a partir, a fazer, a estudar)? Nem pensa: crase é PROIBIDA. Banca adora 'à partir de' justamente porque soa bonito.",
          sub: "Português · Crase"
        },
        {
          kind: "tweet",
          subject: "Direito Administrativo",
          topic: "Atos",
          displayName: "Direito Direto",
          handle: "@direito_direto",
          text: "Anulação = vício de legalidade = efeito EX TUNC (retroage). Revogação = mérito administrativo = efeito EX NUNC (não retroage). Não troque na prova.",
          sub: "Direito Administrativo"
        },
        {
          kind: "tweet",
          subject: "Direito Processual Penal",
          topic: "Inquérito",
          displayName: "Processo Penal Raiz",
          handle: "@penal_raiz",
          text: "Delegado NUNCA pode mandar arquivar inquérito policial (art. 17 do CPP). Nem quando tem certeza absoluta de que o fato é atípico.",
          sub: "Inquérito Policial"
        },
        {
          kind: "tweet",
          subject: "Direito Constitucional",
          topic: "Direitos Fundamentais",
          displayName: "CF na Veia",
          handle: "@cf_naveia",
          text: "Ordem judicial para entrar na casa do morador sem consentimento? SÓ DE DIA. À noite só em flagrante delito, desastre ou para prestar socorro.",
          sub: "Art. 5º, XI · CF/88"
        }
      ];

      var POLL_POOL = [
        {
          kind: "poll",
          subject: "Direito Administrativo",
          topic: "Atos Administrativos",
          question: "Qual ato é VINCULADO e não pode ser negado se o particular cumpriu a lei?",
          options: ["Licença (ex.: CNH)", "Autorização (ex.: porte de arma)"],
          correct: 0,
          pcts: [74, 26],
          why: "Licença é vinculada e declara direito após cumpridos os requisitos legais; autorização é discricionária e precária."
        },
        {
          kind: "poll",
          subject: "Direito Administrativo",
          topic: "Extinção de Atos",
          question: "Qual forma de extinção retroage à origem do ato (efeito EX TUNC)?",
          options: ["Anulação (por ilegalidade)", "Revogação (por mérito)"],
          correct: 0,
          pcts: [79, 21],
          why: "A anulação desfaz ato ilegal desde a origem (ex tunc); a revogação respeita efeitos passados de ato válido (ex nunc)."
        },
        {
          kind: "poll",
          subject: "Direito Administrativo",
          topic: "Poderes",
          question: "Multa da vigilância sanitária em restaurante particular decorre de qual poder?",
          options: ["Poder Disciplinar", "Poder de Polícia"],
          correct: 1,
          pcts: [29, 71],
          why: "Não há vínculo funcional/especial entre o restaurante e o Estado: é restrição geral do Poder de Polícia."
        },
        {
          kind: "poll",
          subject: "Português",
          topic: "Crase",
          question: "Em 'Entreguei o relatório ___ Maria', o acento grave é:",
          options: ["Facultativo (pode usar ou não)", "Proibido antes de nome próprio"],
          correct: 0,
          pcts: [66, 34],
          why: "Antes de nome próprio feminino sem especificação, o artigo 'a' é facultativo — logo a crase também é facultativa."
        },
        {
          kind: "poll",
          subject: "Português",
          topic: "Crase",
          question: "Na frase 'As inscrições começam ___ partir de amanhã', usa-se crase?",
          options: ["Não (antes de verbo é proibida)", "Sim (locução adverbial feminina)"],
          correct: 0,
          pcts: [82, 18],
          why: "'Partir' é verbo no infinitivo, jamais aceita artigo feminino 'a'. Logo, crase é impossível."
        },
        {
          kind: "poll",
          subject: "Direito Processual Penal",
          topic: "Inquérito Policial",
          question: "O inquérito policial em relação à ação penal é:",
          options: ["Obrigatório (sem IP não há denúncia)", "Dispensável (se houver justa causa)"],
          correct: 1,
          pcts: [22, 78],
          why: "Havendo elementos mínimos de autoria e materialidade por outras peças de informação, o MP pode denunciar sem IP."
        },
        {
          kind: "poll",
          subject: "Direito Processual Penal",
          topic: "Inquérito Policial",
          question: "Se o delegado concluir que não houve crime, pode arquivar o inquérito por despacho próprio?",
          options: ["Sim, se fundamentado", "Não (princípio da indisponibilidade)"],
          correct: 1,
          pcts: [19, 81],
          why: "Art. 17 do CPP: a autoridade policial não pode mandar arquivar autos de inquérito."
        },
        {
          kind: "poll",
          subject: "Direito Constitucional",
          topic: "Direitos Fundamentais",
          question: "Com mandado judicial, a polícia pode ingressar em domicílio sem consentimento:",
          options: ["Apenas durante o dia", "De dia ou à noite, com mandado"],
          correct: 0,
          pcts: [73, 27],
          why: "Por determinação judicial, somente durante o dia (art. 5º, XI, CF/88). À noite só flagrante, desastre ou socorro."
        }
      ];

      var DEMO_QUESTIONS = [
        { subject: "Português", topic: "Crase", category: "Modo livre", q: "O acento grave é facultativo antes de nomes próprios femininos quando não houver especificação.", options: ["Certo", "Errado"], correct: 0, whySteps: ["Diante de nome próprio feminino (ex.: Entreguei a Maria / à Maria), o artigo 'a' é facultativo; logo, a crase também é facultativa."], tip: "Regra dos 3 facultativos: pronome possessivo feminino, nome próprio feminino e depois de 'até'." },
        { subject: "Direito Administrativo", topic: "Atos Administrativos", category: "Modo livre", q: "A revogação de um ato administrativo válido produz efeitos retroativos (ex tunc) e pode ser feita pelo Judiciário no exercício de função jurisdicional.", options: ["Certo", "Errado"], correct: 1, whySteps: ["A revogação tem efeitos ex nunc (não retroage) e decorre de mérito (conveniência e oportunidade), cabendo apenas à própria Administração que editou o ato."], tip: "Anulação = ilegalidade = ex tunc (Administração ou Judiciário). Revogação = mérito = ex nunc (só Administração)." },
        { subject: "Direito Constitucional", topic: "Direitos Fundamentais", category: "Modo livre", q: "A casa é asilo inviolável do indivíduo, podendo nela penetrar sem consentimento, a qualquer hora do dia ou da noite, por determinação judicial.", options: ["Certo", "Errado"], correct: 1, whySteps: ["Por determinação judicial, a entrada só é permitida durante o DIA (art. 5º, XI, CF/88). À noite só em flagrante, desastre ou para prestar socorro."], tip: "Ordem judicial = só de dia! Flagrante/desastre/socorro = dia ou noite." },
        { subject: "Direito Processual Penal", topic: "Inquérito Policial", category: "Modo livre", q: "O inquérito policial é procedimento administrativo inquisitório e dispensável ao oferecimento da denúncia quando o titular já dispõe de elementos mínimos de autoria e materialidade.", options: ["Certo", "Errado"], correct: 0, whySteps: ["O IP não é obrigatório para a ação penal: havendo peças de informação suficientes, o MP pode denunciar diretamente."], tip: "Inquérito Policial = escrito, sigiloso, oficial, oficioso, indisponível e dispensável." },
        { subject: "Português", topic: "Concordância", category: "Modo livre", q: "Na frase 'Fazem dez anos que não estudo crase', o verbo fazer está corretamente flexionado no plural.", options: ["Certo", "Errado"], correct: 1, whySteps: ["O verbo 'fazer' indicando tempo decorrido é impessoal, devendo ficar obrigatoriamente na 3ª pessoa do singular: 'Faz dez anos...'."], tip: "Fazer = tempo decorrido ou clima -> sempre no singular (Faz dois meses)." },
        { subject: "Direito Administrativo", topic: "Poderes", category: "Modo livre", q: "A aplicação de multa pela vigilância sanitária a um restaurante que descumpriu normas de higiene decorre do poder disciplinar.", options: ["Certo", "Errado"], correct: 1, whySteps: ["Multar particular sem vínculo específico funcional com a Administração é manifestação do poder de polícia, não do poder disciplinar."], tip: "Disciplinar = vínculo interno/especial. Polícia = restrição geral ao particular." },
        { subject: "Direito Constitucional", topic: "Nacionalidade", category: "Modo livre", q: "São brasileiros natos os nascidos no estrangeiro de pai brasileiro ou de mãe brasileira, desde que registrados em repartição brasileira competente ou venham a residir no Brasil e optem pela nacionalidade após a maioridade.", options: ["Certo", "Errado"], correct: 0, whySteps: ["Redação fiel ao art. 12, I, 'c', da CF/88 (critério sanguíneo + registro ou residência e opção após a maioridade)."], tip: "Registro em consulado OU residência no Brasil + opção após a maioridade." },
        { subject: "Direito Processual Penal", topic: "Prisões", category: "Modo livre", q: "A autoridade policial não pode mandar arquivar os autos do inquérito policial, mesmo quando concluir que o fato investigado é atípico.", options: ["Certo", "Errado"], correct: 0, whySteps: ["Art. 17 do CPP: a autoridade policial não poderá mandar arquivar autos de inquérito (princípio da indisponibilidade)."], tip: "Delegado instaura e relata; quem promove/requer arquivamento é o MP com controle legal." }
      ];

      var DEMO_CAROUSELS = [
        {
          kind: "carousel",
          subject: "Português",
          topic: "Crase",
          title: "4 proibições clássicas de crase",
          slides: [
            { isCover: true, tag: "Português", title: "4 Proibições Clássicas da Crase", subtitle: "Deslize para revisar o que derruba 70% dos candidatos.", totalCards: 5 },
            { tag: "Proibida", title: "1. Antes de verbo", text: "Verbo nunca aceita artigo 'a' antes dele. Se depois do 'a' vem uma ação, crase é impossível.", examples: [{ ok: true, text: "O prazo começa a contar hoje." }, { ok: false, text: "Começou à chover ontem." }], trap: "'A partir de' nunca leva crase porque 'partir' é verbo." },
            { tag: "Proibida", title: "2. Antes de palavra masculina", text: "Sem artigo feminino, não existe crase (exceto 'à moda de' subentendida).", examples: [{ ok: true, text: "Pagamento a prazo." }, { ok: false, text: "Andar à cavalo." }], trap: "'Bife à milanesa' tem crase porque subentende 'à moda de'." },
            { tag: "Proibida", title: "3. Entre palavras repetidas", text: "Expressões espelhadas como face a face, dia a dia e gota a gota nunca recebem acento grave.", examples: [{ ok: true, text: "Ficaram frente a frente." }, { ok: false, text: "Passo à passo." }], trap: "" },
            { tag: "Proibida", title: "4. Singular + 'a' antes de plural", text: "Quando o 'a' está no singular diante de substantivo plural, não há artigo: apenas preposição.", examples: [{ ok: true, text: "Refiro-me a decisões antigas." }, { ok: false, text: "Refiro-me à decisões." }], trap: "Se colocar 'às decisões', aí passa a ser crase obrigatória!" }
          ]
        }
      ];

      function escHtml(s) {
        return String(s == null ? "" : s)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;");
      }

      // Destaca termos-chave (SIGLAS e PALAVRAS EM CAIXA ALTA) e rótulos antes de dois-pontos
      function richInline(s) {
        return escHtml(s)
          .replace(/\b[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}-[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}\b/g, "<strong>$&</strong>")
          .replace(/\b[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{4,}\b/g, "<strong>$&</strong>");
      }

      // Converte texto com quebras de linha em parágrafos, listas com marcadores e listas numeradas
      function fmtRich(text) {
        var out = [];
        var list = null;
        function flush() {
          if (!list) return;
          out.push("<" + list.t + ' class="ig-rich-list">' + list.items.map(function (li) { return "<li>" + li + "</li>"; }).join("") + "</" + list.t + ">");
          list = null;
        }
        function liHtml(s) {
          var m = s.match(/^([^:]{2,42}):\s+(.+)$/);
          return m ? "<strong>" + richInline(m[1]) + ":</strong> " + richInline(m[2]) : richInline(s);
        }
        String(text || "").split(/\n/).forEach(function (raw) {
          var line = raw.trim();
          if (!line) { flush(); return; }
          var b = line.match(/^[•\-–*]\s+(.*)$/);
          var n = line.match(/^(\d+)[.)]\s+(.*)$/);
          if (b) {
            if (!list || list.t !== "ul") { flush(); list = { t: "ul", items: [] }; }
            list.items.push(liHtml(b[1]));
          } else if (n) {
            if (!list || list.t !== "ol") { flush(); list = { t: "ol", items: [] }; }
            list.items.push(liHtml(n[2]));
          } else {
            flush();
            var isHead = /:$/.test(line) && line.length < 70;
            out.push('<p class="' + (isHead ? "ig-rich-h" : "ig-rich-p") + '">' + richInline(line) + "</p>");
          }
        });
        flush();
        return out.join("");
      }

      function haptic(pattern) {
        try {
          if (navigator && typeof navigator.vibrate === "function") {
            navigator.vibrate(pattern);
          }
        } catch (e) {}
      }

      function computeItemUid(item) {
        return item ? window.mhSync.papiragramSavedId(item) : "";
      }

      function loadSavedList() {
        return window.mhSync.readPapiragramSaved();
      }

      function isItemSaved(uid) {
        return uid && savedList.some(function (it) { return computeItemUid(it) === uid; });
      }

      function toggleItemSaved(item) {
        var nowSaved;
        try {
          nowSaved = window.mhSync.togglePapiragramSaved(item);
        } catch (e) {
          window.mhEstudosShowToast("Não consegui atualizar os Salvos. Tenta de novo.");
          return isItemSaved(computeItemUid(item));
        }
        savedList = loadSavedList();
        renderStories();
        haptic(10);
        if (nowSaved) pgRecordAction("saves", 1);
        window.mhEstudosShowToast(nowSaved ? "Guardado nos Salvos" : "Tirou dos Salvos", null, 1800);
        return nowSaved;
      }

      function isoDay(d) {
        var dt = d || new Date();
        return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
      }

      var achEngine = window.mhPapiragramAchievements.create({
        bannerEl: elAchBanner,
        sheetBackdropEl: elSheetBackdrop,
        sheetBodyEl: elSheetBody,
        sheetCloseEl: elSheetClose,
        skipMeta: function () { return usingDemoMode; },
        onMetaChange: updateSessionHud
      });
      var pgMeta = achEngine.getMeta();
      function computePgStreak() { return achEngine.computeStreak(); }
      function pgRecordAction(statKey, amount) {
        achEngine.recordAction(statKey, amount, { bestCombo: sessionStreak });
        pgMeta = achEngine.getMeta();
      }
      function openProfileSheet(event) {
        achEngine.openSheet({
          triggerEl: event && event.currentTarget,
          sessionHits: sessionHits,
          sessionAnswered: sessionAnswered
        });
      }
      if (elSessionPill) elSessionPill.addEventListener("click", openProfileSheet);
      if (elAchBanner) elAchBanner.addEventListener("click", openProfileSheet);

      var comboTimer = null;
      function triggerComboBanner(streak) {
        var celebrations = window.Papiragram && window.Papiragram.celebrations;
        var getMsg = celebrations && celebrations.getHitStreakMessage;
        var msg = typeof getMsg === "function"
          ? getMsg(streak)
          : ((streak === 3 || streak === 5 || streak === 8 || streak === 10 || streak === 15 || streak === 20 || (streak >= 25 && streak % 5 === 0))
            ? streak + " seguidas!"
            : "");
        if (!msg) return;

        haptic([14, 30, 18]);
        if (window.mhMotion && window.mhMotion.pop) {
          window.mhMotion.pop(elSessionPill, "success");
        }
        if (celebrations && typeof celebrations.showComboToast === "function") {
          celebrations.showComboToast(msg);
          return;
        }
        if (!elComboBanner) return;
        elComboBanner.textContent = msg;
        elComboBanner.classList.remove("is-show");
        void elComboBanner.offsetWidth;
        elComboBanner.classList.add("is-show");
        clearTimeout(comboTimer);
        comboTimer = setTimeout(function () {
          elComboBanner.classList.remove("is-show");
          elComboBanner.textContent = "";
        }, 3800);
      }

      function syncThemeUi() {
        var isDark = document.documentElement.getAttribute("data-theme") === "dark";
        elThemeSwitch.setAttribute("aria-pressed", isDark ? "true" : "false");
        elThemeSwitch.setAttribute("aria-label", isDark ? "Ativar tema claro" : "Ativar tema escuro");
        elThemeSwitch.innerHTML = isDark ? ICO_SUN : ICO_MOON;
      }

      elThemeSwitch.addEventListener("click", function () {
        if (window.mhMotion && window.mhMotion.toggleTheme) {
          window.mhMotion.toggleTheme(elThemeSwitch, syncThemeUi);
          return;
        }
        var isDark = document.documentElement.getAttribute("data-theme") === "dark";
        var next = isDark ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem("mh-estudos-theme", next);
        syncThemeUi();
      });

      function clampTweet(txt, maxLen) {
        var clean = String(txt || "").replace(/\s+/g, " ").trim();
        if (!clean) return "";
        if (clean.length <= maxLen) return clean;
        return clean.slice(0, maxLen - 1).replace(/\s+\S*$/, "") + "…";
      }

      function hashNumber(str) {
        var h = 2166136261;
        for (var i = 0; i < str.length; i++) {
          h ^= str.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return Math.abs(h);
      }

      function normalizeQuestion(raw, meta) {
        var subject = meta.subject || "Geral";
        var topic = meta.topic || "Revisão";
        var category = meta.category || "Bateria";
        var reviewText = JSON.stringify([subject, topic, String(raw.q).replace(/\s+/g, " ").trim(),
          Array.isArray(raw.options) ? raw.options.slice().sort() : []]);
        var reviewId = hashNumber(reviewText).toString(36) + "-" +
          hashNumber(reviewText.split("").reverse().join("")).toString(36);
        var provenance = { sourceKey: meta.sourceKey || "", sourceTitle: meta.sourceTitle || "" };
        if (Array.isArray(raw.options) && typeof raw.correct === "number") {
          return Object.assign({}, provenance, {
            kind: "question",
            reviewId: reviewId,
            subject: subject,
            topic: topic,
            category: category,
            cat: raw.cat || topic,
            prompt: raw.prompt || (raw.options.length === 2 ? "Julgue: Certo ou Errado" : "Assinale a alternativa correta"),
            q: raw.q,
            options: raw.options,
            correct: raw.correct,
            whySteps: Array.isArray(raw.whySteps) ? raw.whySteps : [raw.why || ""].filter(Boolean),
            tip: raw.tip || ""
          });
        }
        return Object.assign({}, provenance, {
          kind: "question",
          reviewId: reviewId,
          subject: subject,
          topic: topic,
          category: category,
          cat: raw.cat || topic,
          prompt: raw.prompt || "Julgue: Certo ou Errado",
          q: raw.q,
          options: ["Certo", "Errado"],
          correct: raw.answer ? 0 : 1,
          whySteps: [raw.why || ""].filter(Boolean),
          tip: raw.tip || ""
        });
      }

      function buildCarouselFromBranch(subject, topic, branch) {
        var items = Array.isArray(branch.items) ? branch.items : [];
        if (!items.length) return null;
        var pages = items.slice(0, 9).map(function (item) {
          var trapText = typeof item.trap === "string" ? item.trap.trim() : "";
          var tipText = typeof item.tip === "string" ? item.tip.trim() : "";
          var noteText = trapText || tipText;
          var noteLabel = (trapText || item.trap === true) ? "Pegadinha" : "Dica";
          var exList = Array.isArray(item.examples) ? item.examples.slice(0, 2) : [];
          var bullets = (!exList.length && Array.isArray(item.bullets)) ? item.bullets.slice(0, 2) : [];
          return {
            tag: item.tag || "Ponto-chave",
            title: item.title || "Regra",
            text: item.explanation || item.hint || "",
            examples: exList,
            bullets: bullets,
            trap: noteText,
            trapLabel: noteLabel
          };
        });
        var slides = [{
          isCover: true,
          tag: subject + " · " + topic,
          title: branch.title || topic,
          subtitle: branch.hint || ("Resumo em " + (pages.length + 1) + " cards para revisar deslizando para o lado."),
          totalCards: pages.length + 1
        }].concat(pages);

        return {
          kind: "carousel",
          subject: subject,
          topic: topic,
          title: branch.title || topic,
          slides: slides.slice(0, 10)
        };
      }

      function slugifySubject(s) {
        return String(s || "papiro")
          .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "")
          .slice(0, 18) || "papiro";
      }

      function initials(s) {
        var words = String(s || "PI").trim().split(/\s+/);
        if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
        return (words[0][0] + words[1][0]).toUpperCase();
      }

      function shortSubjectLabel(s) {
        var str = String(s || "Tudo").trim();
        if (str.length <= 10) return str;
        var parts = str.split(/\s+/);
        if (parts[0].toLowerCase() === "direito" && parts.length > 1) {
          return "D. " + parts.slice(1).join(" ").slice(0, 7);
        }
        return str.slice(0, 9);
      }

      function loadLibraryPools() {
        var questions = [];
        var carousels = [];
        var tweets = [];
        var seenTweet = Object.create(null);

        function addTweet(obj) {
          var txt = clampTweet(obj.text, 255);
          if (!txt || txt.length < 32 || seenTweet[txt]) return;
          seenTweet[txt] = true;
          tweets.push(Object.assign({}, obj, {
            kind: "tweet",
            displayName: obj.displayName || (obj.subject + " Direto"),
            handle: obj.handle || ("@papiro_" + slugifySubject(obj.subject)),
            text: txt
          }));
        }

        var library = window.mhLibraryList ? window.mhLibraryList() : [];
        library.forEach(function (it) {
          if (it.kind === "bateria" && Array.isArray(it.config.bank)) {
            it.config.bank.forEach(function (raw) {
              if (!raw || !raw.q) return;
              questions.push(normalizeQuestion(raw, {
                subject: it.subject,
                topic: it.topic,
                category: it.category || "Bateria",
                sourceKey: it.id,
                sourceTitle: it.title
              }));
              if (typeof raw.tip === "string" && raw.tip.trim()) {
                var cleanTip = raw.tip.replace(/^macete\s*:\s*/i, "").trim();
                addTweet({
                  subject: it.subject,
                  topic: it.topic,
                  displayName: "Bizu de " + shortSubjectLabel(it.subject),
                  handle: "@bizu_" + slugifySubject(it.subject),
                  text: cleanTip,
                  sub: it.subject + " · " + it.topic
                });
              }
            });
          }

          if (it.kind === "mapa" && Array.isArray(it.config.branches)) {
            it.config.branches.forEach(function (br) {
              var car = buildCarouselFromBranch(it.subject, it.topic, br);
              if (car) carousels.push(car);
              (br.items || []).forEach(function (node) {
                if (typeof node.trap === "string" && node.trap.trim()) {
                  addTweet({
                    subject: it.subject,
                    topic: it.topic,
                    displayName: "Pegadinha de Banca",
                    handle: "@pegadinha_" + slugifySubject(it.subject),
                    text: node.trap,
                    sub: it.subject + " · " + (node.title || it.topic)
                  });
                } else if (typeof node.tip === "string" && node.tip.trim()) {
                  addTweet({
                    subject: it.subject,
                    topic: it.topic,
                    displayName: "Bizu Direto",
                    handle: "@bizu_" + slugifySubject(it.subject),
                    text: node.tip,
                    sub: it.subject + " · " + (node.title || it.topic)
                  });
                } else if (typeof node.law === "string" && node.law.trim()) {
                  addTweet({
                    subject: it.subject,
                    topic: it.topic,
                    displayName: "Letra de Lei & Súmula",
                    handle: "@lei_" + slugifySubject(it.subject),
                    text: node.law,
                    sub: it.subject + " · " + (node.title || it.topic)
                  });
                } else if (typeof node.explanation === "string" && node.explanation.trim()) {
                  addTweet({
                    subject: it.subject,
                    topic: it.topic,
                    displayName: it.subject + " em 1 Tweet",
                    handle: "@papiro_" + slugifySubject(it.subject),
                    text: node.explanation,
                    sub: it.subject + " · " + (node.title || it.topic)
                  });
                }
              });
            });
          }
        });

        return { questions: questions, carousels: carousels, tweets: tweets };
      }

      var savedList = loadSavedList();
      var libPools = loadLibraryPools();
      var usingDemoMode = false;
      var activeSubject = "Tudo";
      var deck = [];
      var currentIndex = 0;
      var sessionHits = 0;
      var sessionAnswered = 0;
      var sessionStreak = 0;
      var isAnimating = false;
      var isRolling = false;
      var cardStates = {}; // idx -> { chosen, liked, commentOpen, carIndex }

      var countedSlideIndices = { 0: true };
      var feedOffset = 0;
      var feedProgress;
      var feedSource = null;
      var reviewKey = "mh-estudos-papiragram-review";
      var mergeReview = window.mhSync.mergePapiragramReview;
      var reviewHistory = mergeReview(readFeedReview());
      var pendingReview = Object.create(null);
      var demoReviewHistory = Object.create(null);
      var reviewTimer;
      var libraryRevision = window.mhLibraryGetRevision();
      var feedNeedsRefresh = false;

      function readFeedReview() {
        try { return JSON.parse(localStorage.getItem(reviewKey) || "{}") || {}; }
        catch (e) { return {}; }
      }

      function flushFeedReview() {
        if (reviewTimer) clearTimeout(reviewTimer);
        reviewTimer = null;
        if (!Object.keys(pendingReview).length) return;
        try {
          var merged = mergeReview(readFeedReview(), pendingReview);
          localStorage.setItem(reviewKey, JSON.stringify(merged));
          reviewHistory = merged;
          pendingReview = Object.create(null);
        } catch (e) {}
      }

      function rememberFeedQuestion(item, answered) {
        if (!item.reviewId) return;
        var history = usingDemoMode ? demoReviewHistory : reviewHistory;
        var previous = history[item.reviewId];
        var entry = [Math.max(Date.now(), previous ? previous[0] : 0), answered || Boolean(previous && previous[1])];
        history[item.reviewId] = entry;
        if (usingDemoMode) return;
        pendingReview[item.reviewId] = entry;
        if (!reviewTimer) reviewTimer = setTimeout(flushFeedReview, 800);
      }

      function refreshPapiragramData(event) {
        if (event && event.type === "storage" && event.key === "mh-sync-session" && event.oldValue) {
          var oldAccount = JSON.parse(event.oldValue).user_id;
          var newAccount = event.newValue ? JSON.parse(event.newValue).user_id : null;
          if (oldAccount && oldAccount !== newAccount) {
            clearTimeout(reviewTimer);
            reviewTimer = null;
            pendingReview = Object.create(null);
            window.location.reload();
            return;
          }
        }
        if (!event || event.type !== "storage" || !event.key || event.key === reviewKey) {
          var updatedReview = mergeReview(readFeedReview(), pendingReview);
          if (JSON.stringify(updatedReview) !== JSON.stringify(reviewHistory)) {
            reviewHistory = updatedReview;
            if (!usingDemoMode) feedNeedsRefresh = true;
          }
        }
        if (!event || event.type !== "storage" || !event.key || event.key === PG_META_KEY) {
          var wasOpen = elSheetBackdrop && !elSheetBackdrop.hidden;
          pgMeta = achEngine.getMeta();
          if (!usingDemoMode) achEngine.evaluate(true);
          updateSessionHud();
          if (wasOpen) {
            achEngine.openSheet({
              triggerEl: elSessionPill,
              sessionHits: sessionHits,
              sessionAnswered: sessionAnswered
            });
          }
        }
        if (!event || event.type !== "storage" || !event.key || event.key === SAVED_STORAGE_KEY) {
          var updatedSaved = loadSavedList();
          if (JSON.stringify(updatedSaved) !== JSON.stringify(savedList)) {
            savedList = updatedSaved;
            renderStories();
            if (activeSubject === SAVED_FILTER_KEY) rebuildDeck();
            else refreshBookmarkButton();
          }
        }
        var revision = window.mhLibraryGetRevision();
        if (revision === libraryRevision) return;
        libraryRevision = revision;
        libPools = loadLibraryPools();
        if (usingDemoMode || activeSubject === SAVED_FILTER_KEY) return;
        if (activeSubject !== "Tudo" && !libPools.questions.some(function (q) { return q.subject === activeSubject; })) {
          activeSubject = "Tudo";
        }
        renderStories();
        if (!deck.length) rebuildDeck();
        else feedNeedsRefresh = true;
      }

      document.addEventListener("mh-sync-pulled", refreshPapiragramData);
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "hidden") flushFeedReview();
        else refreshPapiragramData();
      });
      window.addEventListener("storage", refreshPapiragramData);
      window.addEventListener("pagehide", flushFeedReview);

      function updateSessionHud() {
        var todayQuestions = pgMeta.questionsByDay[isoDay()] || 0;
        elTodayQuestions.textContent = todayQuestions.toLocaleString("pt-BR");
        var dailyLabel = todayQuestions.toLocaleString("pt-BR") +
          (todayQuestions === 1 ? " questão respondida hoje" : " questões respondidas hoje");
        elTodayCount.setAttribute("aria-label", dailyLabel);
        elTodayCount.title = dailyLabel;
        var streak = computePgStreak();
        var count = streak.toLocaleString("pt-BR");
        var label = count + (streak === 1 ? " dia de ofensiva" : " dias de ofensiva");
        elStreakNum.textContent = count;
        elSessionPill.classList.toggle("is-lit", streak > 0);
        elSessionPill.setAttribute("aria-label", "Abrir ofensiva e conquistas do Papiragram. " + label);
        elSessionPill.title = label;
      }

      function getFilteredPools() {
        var qSrc = usingDemoMode
          ? DEMO_QUESTIONS.map(function (q) { return normalizeQuestion(q, { subject: q.subject, topic: q.topic, category: q.category }); })
          : libPools.questions;

        var cSrc = usingDemoMode ? DEMO_CAROUSELS : libPools.carousels;
        var tSrc = usingDemoMode ? [] : libPools.tweets;
        var pSrc = POLL_POOL;

        if (activeSubject !== "Tudo" && activeSubject !== SAVED_FILTER_KEY) {
          qSrc = qSrc.filter(function (x) { return x.subject === activeSubject; });
          cSrc = cSrc.filter(function (x) { return x.subject === activeSubject; });
          tSrc = tSrc.filter(function (x) { return x.subject === activeSubject; });
          pSrc = pSrc.filter(function (x) { return x.subject === activeSubject; });
        }

        var extraTweets = activeSubject === "Tudo"
          ? MOTIVATIONAL_TWEETS
          : MOTIVATIONAL_TWEETS.filter(function (x) { return x.subject === activeSubject; });

        return {
          questions: qSrc,
          carousels: cSrc,
          tweets: tSrc.concat(extraTweets),
          polls: pSrc,
          photos: PHOTO_POSTS
        };
      }

      function discardUnseenFeed() {
        var frontier = feedProgress.total - feedOffset;
        for (var i = frontier; i < deck.length; i++) delete cardStates[feedOffset + i];
        deck.length = frontier;
        feedSource = window.mhCreatePapiragramFeed(getFilteredPools(), usingDemoMode ? demoReviewHistory : reviewHistory, feedProgress);
        feedNeedsRefresh = false;
      }

      function fillFeed(targetIndex) {
        if (!feedSource || deck.length > targetIndex + 5) return;
        if (feedNeedsRefresh) discardUnseenFeed();
        while (deck.length < targetIndex + 13) {
          var item = feedSource.next();
          if (!item) break;
          deck.push(item);
        }
      }

      function visitSlide(countSwipe) {
        if (activeSubject === SAVED_FILTER_KEY) {
          if (countSwipe && !countedSlideIndices[currentIndex]) {
            countedSlideIndices[currentIndex] = true;
            pgRecordAction("swipes", 1);
          }
          return;
        }
        var item = deck[currentIndex];
        if (item && feedOffset + currentIndex === feedProgress.total) {
          feedProgress.total += 1;
          feedProgress.last = item;
          if (item.kind === "question") {
            feedProgress.lastQuestion = item;
            rememberFeedQuestion(item, false);
          } else {
            feedProgress.extras += 1;
          }
          if (countSwipe) pgRecordAction("swipes", 1);
        }
        // Retém apenas os cards recentes para a navegação de volta.
        if (currentIndex >= 80) {
          for (var i = 0; i < 40; i++) delete cardStates[feedOffset + i];
          deck.splice(0, 40);
          feedOffset += 40;
          currentIndex -= 40;
        }
        fillFeed(currentIndex);
      }

      function rebuildDeck() {
        deck = activeSubject === SAVED_FILTER_KEY ? savedList.slice() : [];
        feedNeedsRefresh = false;
        currentIndex = 0;
        feedOffset = 0;
        feedProgress = { total: 0, extras: 0, last: null, lastQuestion: null };
        feedSource = activeSubject === SAVED_FILTER_KEY ? null :
          window.mhCreatePapiragramFeed(getFilteredPools(), usingDemoMode ? demoReviewHistory : reviewHistory, feedProgress);
        countedSlideIndices = { 0: true };
        cardStates = {};
        fillFeed(currentIndex);
        visitSlide(false);
        renderDeckSlides();
      }

      function renderStories() {
        var base = usingDemoMode ? DEMO_QUESTIONS : libPools.questions;
        var seen = {};
        var subjects = [];
        base.forEach(function (q) {
          if (q.subject && !seen[q.subject]) {
            seen[q.subject] = true;
            subjects.push(q.subject);
          }
        });

        elStories.innerHTML = "";
        if (!subjects.length && !savedList.length) {
          elStories.hidden = true;
          return;
        }
        elStories.hidden = false;

        var items = ["Tudo", SAVED_FILTER_KEY].concat(subjects);
        items.forEach(function (subj) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "ig-story";
          btn.setAttribute("aria-pressed", activeSubject === subj ? "true" : "false");

          var innerHtml = "";
          var lbl = "";
          var countHtml = "";
          if (subj === "Tudo") {
            innerHtml = "ALL";
            lbl = "Mistura";
            btn.setAttribute("title", "Todas as matérias misturadas");
          } else if (subj === SAVED_FILTER_KEY) {
            innerHtml = ICO_BOOKMARK;
            lbl = "Salvos";
            btn.setAttribute("title", "Coleção de posts salvos no Papiragram");
            if (savedList.length > 0) {
              countHtml = '<span class="ig-story__count">' + (savedList.length > 99 ? "99+" : savedList.length) + "</span>";
            }
          } else {
            innerHtml = initials(subj);
            lbl = shortSubjectLabel(subj);
            btn.setAttribute("title", subj);
          }

          btn.innerHTML =
            '<span class="ig-story__ring"><span class="ig-story__inner">' + innerHtml + "</span>" + countHtml + "</span>" +
            '<span class="ig-story__lbl">' + lbl + "</span>";
          if (subj === "Tudo") {
            window.Papiragram?.uiKit?.applyDisciplineAvatar(btn.querySelector(".ig-story__inner"), "mistura");
          }

          btn.addEventListener("click", function () {
            if (isRolling || isAnimating || activeSubject === subj) return;
            activeSubject = subj;
            renderStories();
            if (subj === SAVED_FILTER_KEY) {
              rebuildDeck();
            } else {
              triggerRouletteShuffle(subj === "Tudo" ? "Roleta girada! Feed aleatório" : "Roleta em " + subj, true);
            }
          });
          elStories.appendChild(btn);
        });
      }

      function makeCardHeader(opts) {
        var head = document.createElement("header");
        head.className = "ig-post-head";
        head.innerHTML =
          '<span class="ig-avatar-ring" aria-hidden="true"><span class="ig-avatar-inner">' + opts.initials + "</span></span>" +
          '<div class="ig-author-meta">' +
            '<div class="ig-handle-row"><span class="ig-handle">' + opts.handle + "</span>" + ICO_VERIFIED + "</div>" +
            '<span class="ig-sub-caption">' + opts.caption + "</span>" +
          "</div>" +
          '<span class="ig-free-pill">' + opts.pill + "</span>";
        return head;
      }

      function attachDoubleTapAndHold(targetEl, st, likeBtn, heartBurst) {
        var lastTapAt = 0;
        var holdTimer = null;
        var holdStartX = 0;
        var holdStartY = 0;
        var wasHolding = false;

        function clearHold() {
          clearTimeout(holdTimer);
          holdTimer = null;
          if (wasHolding) {
            wasHolding = false;
            elFrame.classList.remove("is-holding");
          }
        }

        targetEl.addEventListener("pointerdown", function (e) {
          if (e.target.closest("button, a")) return;
          holdStartX = e.clientX;
          holdStartY = e.clientY;
          clearTimeout(holdTimer);
          holdTimer = setTimeout(function () {
            wasHolding = true;
            elFrame.classList.add("is-holding");
            haptic(8);
          }, 340);
        });

        targetEl.addEventListener("pointermove", function (e) {
          if (!holdTimer) return;
          if (Math.abs(e.clientX - holdStartX) > 10 || Math.abs(e.clientY - holdStartY) > 10) {
            clearHold();
          }
        });

        targetEl.addEventListener("pointercancel", clearHold);

        targetEl.addEventListener("pointerup", function (e) {
          var held = wasHolding;
          clearHold();
          if (held || e.target.closest("button, a")) return;
          var now = Date.now();
          if (now - lastTapAt < 290) {
            lastTapAt = 0;
            st.liked = true;
            if (likeBtn) likeBtn.classList.add("is-liked");
            heartBurst.classList.remove("is-pop");
            void heartBurst.offsetWidth;
            heartBurst.classList.add("is-pop");
            haptic(12);
            pgRecordAction("likes", 1);
          } else {
            lastTapAt = now;
          }
        });
      }

      function refreshBookmarkButton() {
        var button = elDeck.querySelector("[data-pg-save]");
        var item = deck[currentIndex];
        if (!button || !item) return;
        var saved = isItemSaved(computeItemUid(item));
        button.classList.toggle("is-saved", saved);
        button.setAttribute("aria-label", saved ? "Remover dos Salvos" : "Salvar no Papiragram");
      }

      function makePostFooter(item, st, extraBtn) {
        var foot = document.createElement("footer");
        foot.className = "ig-post-foot";

        var leftActs = document.createElement("div");
        leftActs.className = "ig-actions-left";

        var likeBtn = document.createElement("button");
        likeBtn.type = "button";
        likeBtn.className = "ig-act-btn" + (st.liked ? " is-liked" : "");
        likeBtn.setAttribute("aria-label", "Curtir post");
        likeBtn.innerHTML = ICO_HEART;
        likeBtn.addEventListener("click", function () {
          st.liked = !st.liked;
          likeBtn.classList.toggle("is-liked", st.liked);
          haptic(10);
          if (st.liked) {
            pgRecordAction("likes", 1);
            if (window.mhMotion && window.mhMotion.pop) {
              window.mhMotion.pop(likeBtn, "success");
            }
          }
        });
        leftActs.appendChild(likeBtn);

        if (extraBtn) leftActs.appendChild(extraBtn);

        foot.appendChild(leftActs);
        if (usingDemoMode) return { foot: foot, likeBtn: likeBtn };

        var uid = computeItemUid(item);
        var saved = isItemSaved(uid);
        var saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.dataset.pgSave = "";
        saveBtn.className = "ig-act-btn" + (saved ? " is-saved" : "");
        saveBtn.setAttribute("aria-label", saved ? "Remover dos Salvos" : "Salvar no Papiragram");
        saveBtn.innerHTML = ICO_BOOKMARK;
        saveBtn.addEventListener("click", function () {
          var nowSaved = toggleItemSaved(item);
          saveBtn.classList.toggle("is-saved", nowSaved);
          saveBtn.setAttribute("aria-label", nowSaved ? "Remover dos Salvos" : "Salvar no Papiragram");
          if (nowSaved && window.mhMotion && window.mhMotion.pop) {
            window.mhMotion.pop(saveBtn, "success");
          }
          if (activeSubject === SAVED_FILTER_KEY && !nowSaved) {
            rebuildDeck();
          }
        });
        foot.appendChild(saveBtn);

        return { foot: foot, likeBtn: likeBtn };
      }

      function recordAnswerResult(hit, actionStatKey) {
        sessionAnswered += 1;
        if (hit) {
          sessionHits += 1;
          sessionStreak += 1;
          haptic(12);
          triggerComboBanner(sessionStreak);
        } else {
          sessionStreak = 0;
          haptic(28);
        }
        pgRecordAction(actionStatKey || "questions", 1);
      }

      function buildQuestionCard(q, idx, st) {
        var isBin = q.options.length === 2;
        var LETTERS = ["A", "B", "C", "D", "E"];
        var card = document.createElement("article");
        card.className = "ig-card";

        card.appendChild(makeCardHeader({
          initials: initials(q.subject),
          handle: "@papiro." + slugifySubject(q.subject),
          caption: q.subject + " · " + q.topic,
          pill: "#" + (idx + 1)
        }));

        var body = document.createElement("div");
        body.className = "ig-post-body";

        var heartBurst = document.createElement("div");
        heartBurst.className = "ig-heart-burst";
        heartBurst.setAttribute("aria-hidden", "true");
        heartBurst.innerHTML = ICO_HEART_BIG;
        body.appendChild(heartBurst);

        var promptRow = document.createElement("div");
        promptRow.className = "ig-prompt-row";
        promptRow.innerHTML =
          '<span class="ig-prompt-tag">' + q.prompt + "</span>" +
          '<span class="ig-topic-pill">' + (q.cat || q.category) + "</span>";
        body.appendChild(promptRow);

        var qEl = document.createElement("p");
        qEl.className = "ig-question-text";
        qEl.textContent = q.q;
        body.appendChild(qEl);

        var optsEl = document.createElement("div");
        optsEl.className = isBin ? "ig-options ig-options--bin" : "ig-options";

        var commentEl = document.createElement("div");
        commentEl.className = "ig-comment";
        commentEl.hidden = !(st.chosen !== null || st.commentOpen);

        var reviewBtn = document.createElement("button");
        reviewBtn.type = "button";
        reviewBtn.className = "mh-btn mh-btn--secondary mh-btn--sm";
        reviewBtn.textContent = st.sentToNotebook ? "No Caderno" : "Revisar depois";
        reviewBtn.disabled = Boolean(st.sentToNotebook);
        reviewBtn.addEventListener("click", function () {
          var kind = st.chosen === q.correct ? "revisao" : "erro";
          var result = window.mhEstudosRecordIssue(q, kind, q.sourceTitle || "Papiragram", {
            sourceKey: q.sourceKey || "papiragram",
            subject: q.subject,
            keepExisting: true
          });
          if (result) {
            st.sentToNotebook = true;
            reviewBtn.textContent = "No Caderno";
            reviewBtn.disabled = true;
          }
          window.mhEstudosShowToast(result === "saved" ? "Guardada no Caderno de Erros" :
            (result ? "Essa questão já está no Caderno" : "Não consegui guardar. Tenta de novo."));
        });

        function renderComment() {
          var stepsHtml = q.whySteps && q.whySteps.length
            ? '<ul class="ig-comment__steps">' + q.whySteps.map(function (s) { return "<li>" + fmtRich(s) + "</li>"; }).join("") + "</ul>"
            : "";
          var cleanTip = q.tip ? String(q.tip).trim() : "";
          var tipHtml = cleanTip
            ? '<p class="ig-comment__tip">' + (/^macete\s*:/i.test(cleanTip) ? cleanTip : ("Macete: " + cleanTip)) + "</p>"
            : "";

          var verdictCls = "ig-comment__verdict--info";
          var verdictTxt = "Comentário do gabarito";
          if (st.chosen !== null) {
            if (st.chosen === q.correct) {
              verdictCls = "ig-comment__verdict--ok";
              verdictTxt = "Na mosca! (" + (isBin ? q.options[q.correct] : LETTERS[q.correct]) + ") A banca chorou nessa.";
            } else {
              verdictCls = "ig-comment__verdict--err";
              verdictTxt = "Atenção · Gabarito: " + (isBin ? q.options[q.correct] : LETTERS[q.correct]);
            }
          }
          commentEl.innerHTML =
            '<div class="ig-comment__verdict ' + verdictCls + '"><span>@papiro.prof · ' + verdictTxt + "</span></div>" +
            stepsHtml + tipHtml;
          if (st.chosen !== null && !usingDemoMode) commentEl.appendChild(reviewBtn);
          commentEl.hidden = !(st.chosen !== null || st.commentOpen);
        }

        function syncOptionStates() {
          var btns = optsEl.querySelectorAll(".ig-opt");
          for (var b = 0; b < btns.length; b++) {
            var optBtn = btns[b];
            var oi = Number(optBtn.dataset.optIndex);
            optBtn.classList.remove("ig-opt--right", "ig-opt--wrong", "ig-opt--dim");
            if (st.chosen !== null) {
              optBtn.disabled = true;
              if (oi === q.correct) optBtn.classList.add("ig-opt--right");
              else if (oi === st.chosen) optBtn.classList.add("ig-opt--wrong");
              else optBtn.classList.add("ig-opt--dim");
            }
          }
        }

        q.options.forEach(function (optText, oi) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = isBin ? "ig-opt ig-opt--bin" : "ig-opt";
          btn.dataset.optIndex = String(oi);
          if (isBin) {
            btn.textContent = optText;
          } else {
            btn.innerHTML = '<span class="ig-opt__let">' + (LETTERS[oi] || (oi + 1)) + '</span><span>' + optText + "</span>";
          }
          btn.addEventListener("click", function () {
            if (st.chosen !== null) return;
            st.chosen = oi;
            st.commentOpen = true;
            var hit = oi === q.correct;
            rememberFeedQuestion(q, true);
            recordAnswerResult(hit);
            if (window.mhMotion && window.mhMotion.pop) {
              window.mhMotion.pop(btn, hit ? "success" : "shake");
            }
            syncOptionStates();
            renderComment();
          });
          optsEl.appendChild(btn);
        });

        body.appendChild(optsEl);
        renderComment();
        syncOptionStates();
        body.appendChild(commentEl);
        card.appendChild(body);

        var commentBtn = document.createElement("button");
        commentBtn.type = "button";
        commentBtn.className = "ig-act-btn";
        commentBtn.setAttribute("aria-label", "Ver explicação");
        commentBtn.innerHTML = ICO_COMMENT;
        commentBtn.addEventListener("click", function () {
          st.commentOpen = !st.commentOpen;
          renderComment();
          if (!commentEl.hidden) commentEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });

        var f = makePostFooter(q, st, commentBtn);
        attachDoubleTapAndHold(body, st, f.likeBtn, heartBurst);
        card.appendChild(f.foot);
        return card;
      }

      function buildTweetCard(post, idx, st) {
        var card = document.createElement("article");
        card.className = "ig-card";

        card.appendChild(makeCardHeader({
          initials: initials(post.subject),
          handle: post.handle || ("@papiro_" + slugifySubject(post.subject)),
          caption: post.subject + " · Post rápido",
          pill: "#" + (idx + 1)
        }));

        var body = document.createElement("div");
        body.className = "ig-post-body";

        var heartBurst = document.createElement("div");
        heartBurst.className = "ig-heart-burst";
        heartBurst.setAttribute("aria-hidden", "true");
        heartBurst.innerHTML = ICO_HEART_BIG;
        body.appendChild(heartBurst);

        var h = hashNumber(post.text || "papiro");
        var replies = 4 + (h % 28);
        var reposts = 12 + (h % 94);
        var likes = 85 + (h % 640);

        var wrap = document.createElement("div");
        wrap.className = "ig-tweet-wrap";
        var box = document.createElement("div");
        box.className = "ig-tweet-card";

        var dName = post.displayName || (post.subject + " Direto");
        var uHandle = post.handle || ("@papiro_" + slugifySubject(post.subject));
        var now = new Date();
        var hhmm = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");

        box.innerHTML =
          '<div class="ig-tweet-top">' +
            '<span class="ig-tweet-av" aria-hidden="true">' + initials(dName) + "</span>" +
            '<div class="ig-tweet-id">' +
              '<span class="ig-tweet-name"><span>' + dName + "</span>" + ICO_VERIFIED + "</span>" +
              '<span class="ig-tweet-user">' + uHandle + "</span>" +
            "</div>" +
            ICO_X_BRAND +
          "</div>" +
          '<p class="ig-tweet-text"></p>' +
          '<div class="ig-tweet-meta">' + hhmm + " · Hoje · " + (post.sub || post.subject) + "</div>" +
          '<div class="ig-tweet-stats">' +
            '<span class="ig-tweet-stat">' + ICO_MINI_REPLY + "<span>" + replies + "</span></span>" +
            '<span class="ig-tweet-stat">' + ICO_REPOST + "<span>" + reposts + "</span></span>" +
            '<span class="ig-tweet-stat">' + ICO_MINI_HEART + "<span>" + likes + "</span></span>" +
          "</div>";

        box.querySelector(".ig-tweet-text").textContent = post.text;
        wrap.appendChild(box);
        body.appendChild(wrap);
        card.appendChild(body);

        var f = makePostFooter(post, st, null);
        attachDoubleTapAndHold(body, st, f.likeBtn, heartBurst);
        card.appendChild(f.foot);
        return card;
      }

      function buildPollCard(post, idx, st) {
        var card = document.createElement("article");
        card.className = "ig-card";

        card.appendChild(makeCardHeader({
          initials: initials(post.subject),
          handle: "@papiro." + slugifySubject(post.subject),
          caption: post.subject + " · Enquete",
          pill: "Enquete"
        }));

        var body = document.createElement("div");
        body.className = "ig-post-body";

        var heartBurst = document.createElement("div");
        heartBurst.className = "ig-heart-burst";
        heartBurst.setAttribute("aria-hidden", "true");
        heartBurst.innerHTML = ICO_HEART_BIG;
        body.appendChild(heartBurst);

        var wrap = document.createElement("div");
        wrap.className = "ig-poll-wrap";

        var box = document.createElement("div");
        box.className = "ig-poll-box";
        box.innerHTML =
          '<span class="ig-poll-kicker">Qual você marca?</span>' +
          '<h3 class="ig-poll-q"></h3>';
        box.querySelector(".ig-poll-q").textContent = post.question;

        var optsEl = document.createElement("div");
        optsEl.className = "ig-poll-opts";

        var whyEl = document.createElement("p");
        whyEl.className = "ig-poll-why";
        whyEl.textContent = post.why;
        whyEl.hidden = st.chosen === null;

        function renderPollOptions() {
          var btns = optsEl.querySelectorAll(".ig-poll-opt");
          for (var i = 0; i < btns.length; i++) {
            var b = btns[i];
            var bar = b.querySelector(".ig-poll-bar");
            var pct = b.querySelector(".ig-poll-pct");
            var oi = Number(b.dataset.optIndex);
            b.classList.remove("is-right", "is-wrong");
            if (st.chosen !== null) {
              b.disabled = true;
              var val = (post.pcts && typeof post.pcts[oi] === "number") ? post.pcts[oi] : (oi === post.correct ? 72 : 28);
              bar.style.width = val + "%";
              pct.textContent = val + "%";
              if (oi === post.correct) b.classList.add("is-right");
              else if (oi === st.chosen) b.classList.add("is-wrong");
            }
          }
          whyEl.hidden = st.chosen === null;
        }

        (post.options || []).forEach(function (label, oi) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "ig-poll-opt";
          b.dataset.optIndex = String(oi);
          b.innerHTML =
            '<span class="ig-poll-bar" aria-hidden="true"></span>' +
            '<span class="ig-poll-lbl"></span>' +
            '<span class="ig-poll-pct"></span>';
          b.querySelector(".ig-poll-lbl").textContent = label;
          b.addEventListener("click", function () {
            if (st.chosen !== null) return;
            st.chosen = oi;
            var hit = oi === post.correct;
            recordAnswerResult(hit, "polls");
            renderPollOptions();
          });
          optsEl.appendChild(b);
        });

        box.appendChild(optsEl);
        box.appendChild(whyEl);
        renderPollOptions();

        wrap.appendChild(box);
        body.appendChild(wrap);
        card.appendChild(body);

        var f = makePostFooter(post, st, null);
        attachDoubleTapAndHold(body, st, f.likeBtn, heartBurst);
        card.appendChild(f.foot);
        return card;
      }

      function buildPhotoCard(post, idx, st) {
        var card = document.createElement("article");
        card.className = "ig-card";

        card.appendChild(makeCardHeader({
          initials: post.initials || "PF",
          handle: post.handle || "@papiro.motivacao",
          caption: post.topic + " · Motivação",
          pill: "#" + (idx + 1)
        }));

        var body = document.createElement("div");
        body.className = "ig-post-body ig-post-body--media";

        var heartBurst = document.createElement("div");
        heartBurst.className = "ig-heart-burst";
        heartBurst.setAttribute("aria-hidden", "true");
        heartBurst.innerHTML = ICO_HEART_BIG;
        body.appendChild(heartBurst);

        var photoBox = document.createElement("div");
        photoBox.className = "ig-photo-box";

        var img = document.createElement("img");
        img.className = "ig-photo-img";
        img.alt = post.badge;
        img.decoding = "async";
        img.loading = idx === 0 ? "eager" : "lazy";
        img.src = post.image;
        photoBox.appendChild(img);

        var badge = document.createElement("span");
        badge.className = "ig-photo-badge";
        badge.textContent = post.badge;
        photoBox.appendChild(badge);
        body.appendChild(photoBox);

        var cap = document.createElement("div");
        cap.className = "ig-photo-caption";
        cap.innerHTML = "<strong>" + post.handle + "</strong>" + post.captionTitle + " " + post.captionText;
        body.appendChild(cap);

        card.appendChild(body);

        var f = makePostFooter(post, st, null);
        attachDoubleTapAndHold(body, st, f.likeBtn, heartBurst);
        card.appendChild(f.foot);
        return card;
      }

      function buildCarouselCard(post, idx, st) {
        var card = document.createElement("article");
        card.className = "ig-card";
        var slides = post.slides || [];
        var total = slides.length;
        var curSlideIdx = st.carIndex || 0;

        card.appendChild(makeCardHeader({
          initials: initials(post.subject),
          handle: "@papiro." + slugifySubject(post.subject),
          caption: post.subject + " · Carrossel",
          pill: "Carrossel"
        }));

        var body = document.createElement("div");
        body.className = "ig-post-body ig-post-body--media";

        var heartBurst = document.createElement("div");
        heartBurst.className = "ig-heart-burst";
        heartBurst.setAttribute("aria-hidden", "true");
        heartBurst.innerHTML = ICO_HEART_BIG;
        body.appendChild(heartBurst);

        var wrap = document.createElement("div");
        wrap.className = "ig-car-wrap";

        var stories = document.createElement("div");
        stories.className = "ig-car-stories";
        stories.setAttribute("aria-hidden", "true");
        var segEls = [];
        slides.forEach(function (_, si) {
          var seg = document.createElement("span");
          seg.className = "ig-car-seg" + (si < curSlideIdx ? " is-done" : si === curSlideIdx ? " is-active" : "");
          stories.appendChild(seg);
          segEls.push(seg);
        });
        wrap.appendChild(stories);

        var counter = document.createElement("span");
        counter.className = "ig-car-counter";
        counter.textContent = (curSlideIdx + 1) + "/" + total;
        wrap.appendChild(counter);

        var track = document.createElement("div");
        track.className = "ig-car-track";

        slides.forEach(function (sl) {
          var panel = document.createElement("div");
          if (sl.isCover) {
            panel.className = "ig-car-item ig-car-item--cover";
            panel.innerHTML =
              '<span class="ig-car-cover-tag">' + sl.tag + "</span>" +
              '<div class="ig-car-cover-bar" aria-hidden="true"></div>' +
              '<h2 class="ig-car-cover-title">' + sl.title + "</h2>" +
              '<p class="ig-car-cover-sub">' + sl.subtitle + "</p>" +
              '<span class="ig-car-cover-hint">' + total + " cards · Deslize para o lado →</span>";
          } else {
            panel.className = "ig-car-item";
            var exHtml = sl.examples && sl.examples.length
              ? '<div class="ig-car-examples">' + sl.examples.map(function (ex) {
                  return '<div class="ig-car-ex ' + (ex.ok ? "ig-car-ex--ok" : "ig-car-ex--err") + '">' +
                    (ex.ok ? "Certo: " : "Errado: ") + ex.text + "</div>";
                }).join("") + "</div>"
              : (sl.bullets && sl.bullets.length
                ? '<div class="ig-car-examples">' + sl.bullets.map(function (bl) {
                    return '<div class="ig-car-ex">' + bl + "</div>";
                  }).join("") + "</div>"
                : "");
            var trapHtml = sl.trap ? '<div class="ig-car-trap">' + (sl.trapLabel || "Pegadinha") + ": " + sl.trap + "</div>" : "";
            panel.innerHTML =
              '<span class="ig-car-tag">' + sl.tag + "</span>" +
              '<h3 class="ig-car-title">' + sl.title + "</h3>" +
              '<div class="ig-car-text">' + fmtRich(sl.text) + "</div>" +
              exHtml + trapHtml;
          }
          track.appendChild(panel);
        });

        var dotsRow = document.createElement("div");
        dotsRow.className = "ig-car-dots";
        var dotEls = [];
        slides.forEach(function (_, di) {
          var dot = document.createElement("span");
          dot.className = "ig-car-dot" + (di === curSlideIdx ? " is-active" : "");
          dotsRow.appendChild(dot);
          dotEls.push(dot);
        });

        track.addEventListener("scroll", function () {
          var w = track.clientWidth || 1;
          var pos = Math.round(track.scrollLeft / w);
          if (pos < 0) pos = 0;
          if (pos >= total) pos = total - 1;
          if (pos !== st.carIndex) {
            st.carIndex = pos;
            counter.textContent = (pos + 1) + "/" + total;
            segEls.forEach(function (s, si) {
              s.classList.toggle("is-done", si < pos);
              s.classList.toggle("is-active", si === pos);
            });
            dotEls.forEach(function (d, di) { d.classList.toggle("is-active", di === pos); });
            if (pos === total - 1 && !st.carFinished) {
              st.carFinished = true;
              pgRecordAction("carousels", 1);
            }
          }
        }, { passive: true });

        var tapStart = null;
        track.addEventListener("pointerdown", function (ev) {
          if (ev.button && ev.button !== 0) return;
          tapStart = { x: ev.clientX, y: ev.clientY, t: performance.now() };
        });
        track.addEventListener("click", function (ev) {
          if (ev.target && ev.target.closest && ev.target.closest("button, a, input, select, textarea")) return;
          if (tapStart && (Math.abs(ev.clientX - tapStart.x) > 10 || Math.abs(ev.clientY - tapStart.y) > 10 || performance.now() - tapStart.t > 360)) {
            tapStart = null;
            return;
          }
          tapStart = null;
          var rect = track.getBoundingClientRect();
          if (!rect.width) return;
          var delta = ((ev.clientX - rect.left) / rect.width) <= 0.25 ? -1 : 1;
          var target = Math.max(0, Math.min(total - 1, (st.carIndex || 0) + delta));
          track.scrollTo({ left: target * track.clientWidth, behavior: "smooth" });
        });

        if (curSlideIdx > 0) {
          requestAnimationFrame(function () {
            track.scrollLeft = curSlideIdx * (track.clientWidth || 0);
          });
        }

        wrap.appendChild(track);
        wrap.appendChild(dotsRow);
        body.appendChild(wrap);
        card.appendChild(body);

        var f = makePostFooter(post, st, null);
        attachDoubleTapAndHold(body, st, f.likeBtn, heartBurst);
        card.appendChild(f.foot);
        return card;
      }

      function buildSlideElement(item, idx) {
        idx += feedOffset;
        var slide = document.createElement("div");
        slide.className = "ig-slide";
        slide.dataset.index = String(idx);
        slide.dataset.kind = item.kind || "question";

        var st = cardStates[idx] || (cardStates[idx] = { chosen: null, liked: false, commentOpen: false, carIndex: 0 });
        var card;
        if (item.kind === "tweet") {
          card = buildTweetCard(item, idx, st);
        } else if (item.kind === "poll") {
          card = buildPollCard(item, idx, st);
        } else if (item.kind === "photo") {
          card = buildPhotoCard(item, idx, st);
        } else if (item.kind === "carousel") {
          card = buildCarouselCard(item, idx, st);
        } else {
          card = buildQuestionCard(item, idx, st);
        }

        slide.appendChild(card);
        return slide;
      }

      function renderDeckSlides() {
        elDeck.innerHTML = "";
        if (!deck.length) {
          var empty = document.createElement("div");
          empty.className = "ig-empty-wrap";

          if (activeSubject === SAVED_FILTER_KEY) {
            empty.innerHTML =
              '<div class="ig-empty-card">' +
                '<div class="ig-empty-ring"><div class="ig-empty-ring-in">' + ICO_BOOKMARK + "</div></div>" +
                '<h2 style="margin:0;font-size:18px;font-weight:800">Nada nos Salvos ainda</h2>' +
                '<p style="margin:0;font-size:13px;color:var(--ig-text-muted);line-height:1.5">' +
                  "Quando cair numa casca de banana ou achar um bizu bom, toca no marcador lá embaixo pra guardar aqui sem sujar seu Caderno de Erros." +
                "</p>" +
                '<button id="btn-back-mix" type="button" class="ig-demo-btn">Voltar pra Mistura</button>' +
              "</div>";
            elDeck.appendChild(empty);
            var backBtn = document.getElementById("btn-back-mix");
            if (backBtn) {
              backBtn.addEventListener("click", function () {
                activeSubject = "Tudo";
                renderStories();
                rebuildDeck();
              });
            }
            return;
          }

          empty.innerHTML =
            '<div class="ig-empty-card">' +
              '<div class="ig-empty-ring"><div class="ig-empty-ring-in">' + ICO_DICE + "</div></div>" +
              '<h2 style="margin:0;font-size:18px;font-weight:800">Acervo ainda tá zerado</h2>' +
              '<p style="margin:0;font-size:13px;color:var(--ig-text-muted);line-height:1.5">' +
                "Você ainda não colou nenhuma bateria no Acervo, mas dá pra brincar agora com o pack rápido sem sujar métrica nenhuma." +
              "</p>" +
              '<button id="btn-start-demo-reels" type="button" class="ig-demo-btn">Testar no pack rápido (8Q)</button>' +
              '<a href="index.html" style="font-size:13px;font-weight:700;color:var(--ig-verified);text-decoration:none">Voltar para o Acervo</a>' +
            "</div>";
          elDeck.appendChild(empty);
          var demoBtn = document.getElementById("btn-start-demo-reels");
          if (demoBtn) {
            demoBtn.addEventListener("click", function () {
              usingDemoMode = true;
              renderStories();
              rebuildDeck();
            });
          }
          return;
        }

        var slide = buildSlideElement(deck[currentIndex], currentIndex);
        slide.style.transform = "translate3d(0, 0, 0)";
        elDeck.appendChild(slide);
      }

      function animateTransform(el, fromY, toY, durationMs, onDone) {
        var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reduced) {
          el.style.transform = toY === 0 ? "translate3d(0, 0, 0)" : "translate3d(0, " + toY + "px, 0)";
          if (onDone) onDone();
          return;
        }
        el.style.transition = "transform " + (durationMs || 260) + "ms cubic-bezier(0.22, 1, 0.36, 1)";
        el.style.transform = "translate3d(0, " + toY + "px, 0)";
        setTimeout(function () {
          el.style.transition = "";
          if (onDone) onDone();
        }, (durationMs || 260) + 16);
      }

      function goToSlide(targetIdx, dirHint) {
        if (isAnimating || isRolling || !deck.length) return;
        if (targetIdx < 0) {
          triggerRouletteShuffle("Roleta girada! Feed atualizado");
          return;
        }
        fillFeed(targetIdx);
        if (targetIdx >= deck.length) {
          if (activeSubject !== SAVED_FILTER_KEY) return;
          targetIdx = 0;
        }

        var h = elStage.clientHeight || 600;
        var dir = typeof dirHint === "number" ? dirHint : (targetIdx > currentIndex ? 1 : -1);
        var curSlide = elDeck.querySelector(".ig-slide");
        var nextSlide = buildSlideElement(deck[targetIdx], targetIdx);

        isAnimating = true;
        currentIndex = targetIdx;
        visitSlide(true);
        nextSlide.style.transform = "translate3d(0, " + (dir > 0 ? h : -h) + "px, 0)";
        elDeck.appendChild(nextSlide);
        void nextSlide.offsetHeight;

        if (curSlide) {
          animateTransform(curSlide, 0, dir > 0 ? -h : h, 280, function () {
            if (curSlide.parentNode) curSlide.parentNode.removeChild(curSlide);
          });
        }
        animateTransform(nextSlide, dir > 0 ? h : -h, 0, 280, function () {
          isAnimating = false;
        });
      }

      function triggerRouletteShuffle(msg, changedSubject) {
        if (isRolling || isAnimating) return;
        if (activeSubject === SAVED_FILTER_KEY) {
          deck.sort(function () { return Math.random() - 0.5; });
          currentIndex = 0;
          countedSlideIndices = { 0: true };
          cardStates = {};
          renderDeckSlides();
          if (window.mhEstudosShowToast) window.mhEstudosShowToast("Salvos reembaralhados", null, 1800);
          return;
        }

        var pools = getFilteredPools();
        if (!pools.questions.length) {
          if (changedSubject) rebuildDeck();
          return;
        }

        isRolling = true;
        haptic(18);
        elDiceBtn.classList.add("is-spinning");
        elPullZone.classList.add("is-visible", "is-armed");
        elRouletteWheel.classList.add("is-rolling");
        elPullLabel.textContent = "Girando roleta...";

        var h = elStage.clientHeight || 600;
        elDeck.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
        elDeck.style.transform = "translate3d(0, 74px, 0)";

        setTimeout(function () {
          if (changedSubject) {
            rebuildDeck();
          } else {
            currentIndex = feedProgress.total - feedOffset;
            discardUnseenFeed();
            fillFeed(currentIndex);
            visitSlide(false);
            renderDeckSlides();
          }
          pgRecordAction("roulettes", 1);

          elDeck.style.transition = "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)";
          elDeck.style.transform = "translate3d(0, 0, 0)";

          var fresh = elDeck.querySelector(".ig-slide");
          if (fresh) {
            fresh.style.transform = "translate3d(0, " + Math.round(h * 0.28) + "px, 0)";
            void fresh.offsetHeight;
            animateTransform(fresh, Math.round(h * 0.28), 0, 260, function () {
              isRolling = false;
            });
          } else {
            isRolling = false;
          }

          elPullZone.classList.remove("is-visible", "is-armed");
          elRouletteWheel.classList.remove("is-rolling");
          elDiceBtn.classList.remove("is-spinning");
          elDeck.style.transition = "";

          if (window.mhEstudosShowToast && msg) {
            window.mhEstudosShowToast(msg, null, 2200);
          }
        }, 560);
      }

      elDiceBtn.addEventListener("click", function () {
        triggerRouletteShuffle("Roleta girada! Feed atualizado");
      });

      var dragState = null;

      function beginVerticalDrag(clientX, clientY, fromHeader, targetEl) {
        if (isAnimating || isRolling || !deck.length) return;
        dragState = {
          startX: clientX,
          startY: clientY,
          lastY: clientY,
          startTime: Date.now(),
          fromHeader: Boolean(fromHeader),
          scroller: targetEl && targetEl.closest ? targetEl.closest(".ig-post-body, .ig-car-item") : null,
          inCarousel: Boolean(targetEl && targetEl.closest && targetEl.closest(".ig-car-track")),
          mode: null,
          curSlide: elDeck.querySelector(".ig-slide"),
          peekSlide: null,
          stageH: elStage.clientHeight || 600
        };
      }

      function moveVerticalDrag(clientX, clientY) {
        if (!dragState) return;
        var dx = clientX - dragState.startX;
        var dy = clientY - dragState.startY;
        dragState.lastY = clientY;

        if (!dragState.mode) {
          if (dragState.inCarousel && Math.abs(dx) > 8 && Math.abs(dx) >= Math.abs(dy)) {
            dragState = null;
            return;
          }
          if (Math.abs(dy) < 10 || Math.abs(dx) > Math.abs(dy) * 1.15) return;
          if (!dragState.fromHeader && dragState.scroller && dragState.scroller.scrollHeight > dragState.scroller.clientHeight + 4) {
            var sc = dragState.scroller;
            var atTop = sc.scrollTop <= 2;
            var atBottom = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2;
            if ((dy < 0 && !atBottom) || (dy > 0 && !atTop)) {
              dragState = null;
              return;
            }
          }
          if (dy > 0 && (currentIndex === 0 || dragState.fromHeader)) {
            dragState.mode = "pull";
          } else if (dy < 0) {
            dragState.mode = "next";
            var nextIdx = currentIndex + 1;
            fillFeed(nextIdx);
            if (nextIdx >= deck.length && activeSubject === SAVED_FILTER_KEY) nextIdx = 0;
            if (nextIdx < deck.length) {
              dragState.peekSlide = buildSlideElement(deck[nextIdx], nextIdx);
              dragState.peekSlide.style.transform = "translate3d(0, " + dragState.stageH + "px, 0)";
              elDeck.appendChild(dragState.peekSlide);
            }
          } else if (dy > 0 && currentIndex > 0) {
            dragState.mode = "prev";
            dragState.peekSlide = buildSlideElement(deck[currentIndex - 1], currentIndex - 1);
            dragState.peekSlide.style.transform = "translate3d(0, " + (-dragState.stageH) + "px, 0)";
            elDeck.appendChild(dragState.peekSlide);
          }
        }

        elFrame.classList.remove("is-holding");

        if (dragState.mode === "pull") {
          var pullDist = Math.min(110, Math.max(0, dy * 0.55));
          elDeck.style.transform = "translate3d(0, " + Math.round(pullDist) + "px, 0)";
          elPullZone.classList.add("is-visible");
          elRouletteWheel.style.transform = "rotate(" + Math.round(pullDist * 3.2) + "deg)";
          if (pullDist >= 60) {
            elPullZone.classList.add("is-armed");
            elPullLabel.textContent = "Solte para girar a roleta!";
          } else {
            elPullZone.classList.remove("is-armed");
            elPullLabel.textContent = "Puxe para embaralhar";
          }
          return;
        }

        if (dragState.mode === "next" && dy < 0) {
          var shiftUp = Math.max(-dragState.stageH, dy);
          if (dragState.curSlide) {
            dragState.curSlide.style.transform = "translate3d(0, " + Math.round(shiftUp) + "px, 0)";
          }
          if (dragState.peekSlide) {
            dragState.peekSlide.style.transform = "translate3d(0, " + Math.round(dragState.stageH + shiftUp) + "px, 0)";
          }
        } else if (dragState.mode === "prev" && dy > 0) {
          var shiftDown = Math.min(dragState.stageH, dy);
          if (dragState.curSlide) {
            dragState.curSlide.style.transform = "translate3d(0, " + Math.round(shiftDown) + "px, 0)";
          }
          if (dragState.peekSlide) {
            dragState.peekSlide.style.transform = "translate3d(0, " + Math.round(-dragState.stageH + shiftDown) + "px, 0)";
          }
        }
      }

      function endVerticalDrag() {
        if (!dragState) return;
        var st = dragState;
        dragState = null;
        if (!st.mode) return;

        var dy = st.lastY - st.startY;
        var dt = Math.max(1, Date.now() - st.startTime);
        var velocity = Math.abs(dy) / dt;

        if (st.mode === "pull") {
          elRouletteWheel.style.transform = "";
          var pullDist = Math.min(110, Math.max(0, dy * 0.55));
          if (pullDist >= 60) {
            triggerRouletteShuffle("Roleta girada! Feed atualizado");
          } else {
            elPullZone.classList.remove("is-visible", "is-armed");
            animateTransform(elDeck, pullDist, 0, 220);
          }
          return;
        }

        var committed = Math.abs(dy) >= 64 || (Math.abs(dy) >= 24 && velocity > 0.35);
        if (st.mode === "next") {
          if (committed) {
            if (!st.peekSlide) {
              if (st.curSlide) animateTransform(st.curSlide, dy, 0, 180);
              return;
            }
            isAnimating = true;
            currentIndex = currentIndex + 1 >= deck.length ? 0 : currentIndex + 1;
            visitSlide(true);
            if (st.curSlide) {
              animateTransform(st.curSlide, dy, -st.stageH, 240, function () {
                if (st.curSlide.parentNode) st.curSlide.parentNode.removeChild(st.curSlide);
              });
            }
            if (st.peekSlide) {
              animateTransform(st.peekSlide, st.stageH + dy, 0, 240, function () {
                isAnimating = false;
              });
            } else {
              isAnimating = false;
            }
          } else {
            if (st.curSlide) animateTransform(st.curSlide, dy, 0, 220);
            if (st.peekSlide) {
              animateTransform(st.peekSlide, st.stageH + dy, st.stageH, 220, function () {
                if (st.peekSlide.parentNode) st.peekSlide.parentNode.removeChild(st.peekSlide);
              });
            }
          }
          return;
        }

        if (st.mode === "prev") {
          if (committed && currentIndex > 0) {
            isAnimating = true;
            currentIndex -= 1;
            if (st.curSlide) {
              animateTransform(st.curSlide, dy, st.stageH, 240, function () {
                if (st.curSlide.parentNode) st.curSlide.parentNode.removeChild(st.curSlide);
              });
            }
            if (st.peekSlide) {
              animateTransform(st.peekSlide, -st.stageH + dy, 0, 240, function () {
                isAnimating = false;
              });
            } else {
              isAnimating = false;
            }
          } else {
            if (st.curSlide) animateTransform(st.curSlide, dy, 0, 220);
            if (st.peekSlide) {
              animateTransform(st.peekSlide, -st.stageH + dy, -st.stageH, 220, function () {
                if (st.peekSlide.parentNode) st.peekSlide.parentNode.removeChild(st.peekSlide);
              });
            }
          }
        }
      }

      elStage.addEventListener("touchstart", function (e) {
        if (e.touches.length !== 1) return;
        beginVerticalDrag(e.touches[0].clientX, e.touches[0].clientY, false, e.target);
      }, { passive: true });
      elStage.addEventListener("touchmove", function (e) {
        if (e.touches.length !== 1 || !dragState) return;
        moveVerticalDrag(e.touches[0].clientX, e.touches[0].clientY);
        if (dragState && dragState.mode) e.preventDefault();
      }, { passive: false });
      elStage.addEventListener("touchend", endVerticalDrag);
      elStage.addEventListener("touchcancel", endVerticalDrag);

      [elTopbar, elStories].forEach(function (bar) {
        bar.addEventListener("touchstart", function (e) {
          if (e.touches.length !== 1) return;
          beginVerticalDrag(e.touches[0].clientX, e.touches[0].clientY, true, e.target);
        }, { passive: true });
        bar.addEventListener("touchmove", function (e) {
          if (e.touches.length !== 1 || !dragState) return;
          moveVerticalDrag(e.touches[0].clientX, e.touches[0].clientY);
          if (dragState && dragState.mode === "pull") e.preventDefault();
        }, { passive: false });
        bar.addEventListener("touchend", endVerticalDrag);
      });

      elStage.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "touch" || e.button !== 0 || e.target.closest("button, a")) return;
        beginVerticalDrag(e.clientX, e.clientY, false, e.target);
      });
      window.addEventListener("pointermove", function (e) {
        if (!dragState || e.pointerType === "touch") return;
        moveVerticalDrag(e.clientX, e.clientY);
      });
      window.addEventListener("pointerup", function (e) {
        if (e.pointerType === "touch") return;
        endVerticalDrag();
      });

      var wheelLock = false;
      elStage.addEventListener("wheel", function (e) {
        if (wheelLock || isAnimating || isRolling || !deck.length) return;
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        if (Math.abs(e.deltaY) < 28) return;
        var scroller = e.target.closest(".ig-post-body, .ig-car-item");
        if (scroller && scroller.scrollHeight > scroller.clientHeight + 4) {
          var atTop = scroller.scrollTop <= 2;
          var atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
          if ((e.deltaY > 0 && !atBottom) || (e.deltaY < 0 && !atTop)) return;
        }
        e.preventDefault();
        wheelLock = true;
        if (e.deltaY > 0) {
          goToSlide(currentIndex + 1, 1);
        } else if (currentIndex > 0) {
          goToSlide(currentIndex - 1, -1);
        } else {
          triggerRouletteShuffle("Roleta girada! Feed atualizado");
        }
        setTimeout(function () { wheelLock = false; }, 380);
      }, { passive: false });

      window.addEventListener("keydown", function (e) {
        if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName) || !elSheetBackdrop.hidden) return;
        if (e.key === "ArrowDown" || e.key === "j") {
          e.preventDefault();
          goToSlide(currentIndex + 1, 1);
        } else if (e.key === "ArrowUp" || e.key === "k") {
          e.preventDefault();
          goToSlide(currentIndex - 1, -1);
        } else if (e.key === "r" || e.key === "R") {
          triggerRouletteShuffle("Roleta girada! Feed atualizado");
        }
      });

      syncThemeUi();
      updateSessionHud();
      setInterval(updateSessionHud, 60000);
      renderStories();
      rebuildDeck();
    })();
