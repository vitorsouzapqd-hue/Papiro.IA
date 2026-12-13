(function () {
  "use strict";
  if (!window.PAPIRAGRAM_LOCAL_ONBOARDING) return;

  const { element } = window.mhPapiragramUi;
  const normalize = window.mhPapiragramContracts.normalizeApprovedCard;
  const id = n => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
  // Conteúdo da carga universal, usado sem enviar respostas ao Supabase.
  const fixture = [
    [1,"question",{"banca":"Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"Durante diligência noturna sem mandado judicial, policiais ouviram gritos de socorro vindos do interior de uma residência e nela ingressaram sem o consentimento do morador. Nessa situação, a conduta policial encontra amparo na Constituição Federal, independentemente do horário.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"C","comentario":"Art. 5º, XI, da CF/88. Em caso de flagrante delito, desastre ou para prestar socorro, o ingresso sem consentimento do morador é permitido a qualquer hora do dia ou da noite. Apenas a determinação judicial exige ingresso durante o dia.","ponto_chave":"Dia = ordem judicial. Qualquer hora = flagrante, desastre ou socorro."}],
    [2,"question",{"banca":"Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"No período 'Os servidores se colocaram à disposição da comissão para prestar esclarecimentos a partir da próxima semana', a substituição de 'a partir' por 'à partir' manteria a correção gramatical do texto, por se tratar de locução prepositiva.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"E","comentario":"Não ocorre crase antes de verbos no infinitivo ('partir'), pois verbos não admitem artigo definido feminino 'a'. Em 'à disposição', há crase por ser locução adverbial feminina; em 'a partir', nunca.","ponto_chave":"Antes de verbo no infinitivo, nunca há crase."}],
    [3,"question",{"banca":"FGV","ano":null,"orgao":"","formato":"multipla_escolha","enunciado":"Em município brasileiro, o Prefeito editou ato administrativo discricionário, observando todos os requisitos de competência, forma e finalidade previstos em lei, autorizando a instalação de feira noturna em praça pública. Meses depois, o Ministério Público ajuizou ação sustentando que o local escolhido gerava trânsito intenso e que outra praça próxima seria mais conveniente ao interesse público. Ao julgar o pedido, o juiz de direito decidiu revogar o ato administrativo e determinar a mudança da feira para o outro endereço. À luz do controle judicial dos atos administrativos, a decisão judicial é:","alternativas":[{"id":"A","texto":"Válida, pois o Poder Judiciário pode revogar atos discricionários quando o interesse público recomendar solução mais conveniente."},{"id":"B","texto":"Válida, desde que o juiz respeite os efeitos ex nunc da revogação e resguarde os direitos adquiridos dos feirantes."},{"id":"C","texto":"Inválida, porque o Judiciário só pode anular atos ilegais, cabendo exclusivamente à própria Administração revogar ato legal por mérito."},{"id":"D","texto":"Inválida apenas porque o Ministério Público não possui legitimidade para questionar atos discricionários do Prefeito."}],"gabarito":"C","comentario":"No controle jurisdicional dos atos administrativos, o Poder Judiciário verifica apenas a legalidade (podendo anular atos ilegais). A revogação envolve o mérito administrativo (conveniência e oportunidade) de um ato válido, competência privativa da própria Administração que editou o ato.","ponto_chave":"Judiciário anula (ilegalidade), mas nunca revoga ato de outro Poder (mérito)."}],
    [3,"carousel",{"titulo":"Anulação vs. Revogação em 10 segundos","handle":"@papiro","slides":[{"ordem":1,"titulo":"A pegadinha clássica","corpo":"Anular ≠ Revogar. As bancas trocam essas duas palavras para testar os limites do controle judicial."},{"ordem":2,"titulo":"Anulação (Ilegalidade)","corpo":"Ato com vício de lei. Pode ser feita pela Administração ou pelo Judiciário. Efeitos retroativos (ex tunc)."},{"ordem":3,"titulo":"Revogação (Mérito)","corpo":"Ato legal, mas inconveniente. Só a própria Administração faz. O Judiciário nunca revoga ato do Executivo."}]}],
    [4,"question",{"banca":"Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"De acordo com a Súmula 473 do Supremo Tribunal Federal, a Administração Pública pode anular seus próprios atos quando eivados de vícios que os tornam ilegais, bem como revogá-los por motivo de conveniência ou oportunidade, respeitados os direitos adquiridos.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"C","comentario":"Redação consolidada da Súmula 473 do STF: ilegalidade gera anulação (porque de atos ilegais não se originam direitos); conveniência e oportunidade geram revogação, respeitados os direitos adquiridos.","ponto_chave":"Súmula 473 STF: ilegalidade → anula; mérito → revoga."}],
    [5,"question",{"banca":"FGV","ano":null,"orgao":"","formato":"multipla_escolha","enunciado":"Assinale a alternativa em que o emprego da vírgula está integralmente de acordo com a norma-padrão da língua portuguesa.","alternativas":[{"id":"A","texto":"Os candidatos aprovados nas etapas iniciais do certame nacional, aguardam a convocação oficial."},{"id":"B","texto":"Na manhã de ontem, a comissão organizadora publicou o novo cronograma do concurso."},{"id":"C","texto":"O diretor do departamento assinou, todos os termos de posse ainda nesta semana."},{"id":"D","texto":"Os novos servidores receberam, as instruções iniciais logo após a assinatura do termo."}],"gabarito":"B","comentario":"Na alternativa B, a vírgula isola corretamente o adjunto adverbial de tempo deslocado para o início da frase ('Na manhã de ontem'). Nas demais, há erro grave ao separar o sujeito do verbo (A) ou o verbo do objeto direto (C e D).","ponto_chave":"Nunca separe sujeito do verbo nem verbo do complemento por vírgula simples."}],
    [5,"carousel",{"titulo":"3 regras de vírgula que salvam pontos","handle":"@papiro","slides":[{"ordem":1,"titulo":"O que realmente cai","corpo":"Em questões de pontuação, ache primeiro o SUJEITO e o VERBO."},{"ordem":2,"titulo":"Proibição absoluta","corpo":"Nunca separe sujeito do verbo (\"Os agentes, chegaram\") nem verbo do complemento (\"O juiz assinou, a sentença\")."},{"ordem":3,"titulo":"Explicativa vs. Restritiva","corpo":"Com vírgula, vale para todos; sem vírgula, restringe a uma parte do grupo."}]}],
    [6,"question",{"banca":"Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"O habeas data é o remédio constitucional adequado para que qualquer cidadão obtenha certidão de nascimento de terceiro em cartório de registro civil, independentemente de prévia recusa na via administrativa.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"E","comentario":"Art. 5º, LXXII, da CF/88 e Súmula 2 do STJ. O habeas data tem caráter personalíssimo (destina-se a informações relativas à própria pessoa do impetrante) e exige prova da recusa administrativa anterior.","ponto_chave":"Habeas data = dados da própria pessoa do impetrante + recusa prévia."}],
    [7,"question",{"banca":"FGV","ano":null,"orgao":"","formato":"multipla_escolha","enunciado":"Assinale a opção em que a concordância verbal respeita integralmente a norma-padrão da língua portuguesa.","alternativas":[{"id":"A","texto":"Deve haver novas convocações ainda este semestre, pois existem cargos vagos no órgão."},{"id":"B","texto":"Devem haver novas convocações ainda este semestre, pois existem cargos vagos no órgão."},{"id":"C","texto":"Fazem dois anos que o último edital foi publicado pela banca examinadora."},{"id":"D","texto":"Deve existir novas convocações ainda este semestre, conforme anunciou a diretoria."}],"gabarito":"A","comentario":"O verbo 'haver' no sentido de existir é impessoal e transmite essa impessoalidade ao auxiliar ('Deve haver'). Já o verbo 'existir' é pessoal e concorda com o sujeito no plural ('existem cargos vagos'). O verbo 'fazer' indicando tempo também fica no singular ('Faz dois anos').","ponto_chave":"Haver (= existir) e fazer (tempo) travam no singular; existir vai ao plural."}],
    [8,"question",{"banca":"Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"De acordo com a Constituição Federal, o cargo de Ministro de Estado da Defesa pode ser ocupado por brasileiro naturalizado, desde que aprovado pelo Senado Federal, ao passo que o de Presidente da Câmara dos Deputados é privativo de brasileiro nato.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"E","comentario":"Art. 12, § 3º, da CF/88. Ambos os cargos são privativos de brasileiro nato (mnemônico MP3.COM: Ministro do STF, Presidentes da República/Câmara/Senado, Carreira diplomática, Oficial das Forças Armadas e Ministro da Defesa).","ponto_chave":"MP3.COM = todos privativos de brasileiro nato, inclusive Ministro da Defesa."}],
    [9,"question",{"banca":"Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"Embora a autoexecutoriedade permita à Administração Pública executar diretamente determinadas medidas de polícia administrativa sem prévia autorização judicial, a cobrança forçada de multa administrativa não paga exige a via judicial.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"C","comentario":"A autoexecutoriedade autoriza medidas diretas previstas em lei ou urgentes (como interdição de estabelecimento irregular), mas não abrange a cobrança coercitiva de multas, que depende de inscrição em dívida ativa e execução fiscal judicial.","ponto_chave":"Autoexecutoriedade executa direto, mas cobrança forçada de multa exige via judicial."}],
    [10,"question",{"banca":"FGV","ano":null,"orgao":"","formato":"multipla_escolha","enunciado":"Determinado município editou decreto proibindo o funcionamento de farmácias nos finais de semana dentro da área urbana, sem justificativa sanitária, apenas para beneficiar um estabelecimento específico situado na rodovia. Sob a ótica dos princípios constitucionais da Administração Pública, a conduta viola diretamente o princípio da:","alternativas":[{"id":"A","texto":"Presunção de veracidade"},{"id":"B","texto":"Autoexecutoriedade"},{"id":"C","texto":"Hierarquia funcional"},{"id":"D","texto":"Impessoalidade"}],"gabarito":"D","comentario":"Art. 37, caput, da CF/88. O princípio da impessoalidade veda que a atuação administrativa seja direcionada a favorecer ou prejudicar pessoas específicas (desvio de finalidade).","ponto_chave":"Favorecimento ou perseguição pessoal no ato público viola a impessoalidade."}]
  ];
  const cards = fixture.map(([step, cardType, payload], index) => ({
    step,
    ...normalize({ id: id(index + 20), status: "aprovado", card_type: cardType, content_payload: payload })
  }));
  const steps = Array.from({ length: 10 }, (_, index) => {
    const step = index + 1;
    const trap = step === 3;
    const carousel = cards.find(card => card.step === step && card.card_type === "carousel") || null;
    return {
      step_order: step, card: cards.find(card => card.step === step && card.card_type === "question"),
      is_trap: trap, trap_accuracy_label: trap ? "Pegadinha vencida de primeira" : null,
      reinforcement_card: trap ? carousel : null, bonus_card: step === 5 ? carousel : null
    };
  });
  const exams = [
    { id: id(1), career_group: "policial", title: "Polícia Federal · Agente e Escrivão" },
    { id: id(101), career_group: "policial", title: "PRF · Policial Rodoviário Federal" },
    { id: id(102), career_group: "policial", title: "Polícia Civil (PCDF / PCSP)" },
    { id: id(103), career_group: "policial", title: "Polícia Penal Federal (DEPEN)" },
    { id: id(104), career_group: "policial", title: "Polícia Militar · Soldado e Oficial" },
    { id: id(105), career_group: "policial", title: "Perito Criminal Federal" },
    { id: id(2), career_group: "tribunais", title: "TSE Unificado · Técnico e Analista" },
    { id: id(201), career_group: "tribunais", title: "TRF (1ª a 6ª Região)" },
    { id: id(202), career_group: "tribunais", title: "TRT · Técnico e Analista Judiciário" },
    { id: id(203), career_group: "tribunais", title: "TJ-SP · Escrevente Técnico Judiciário" },
    { id: id(204), career_group: "tribunais", title: "MPU · Técnico e Analista" },
    { id: id(205), career_group: "tribunais", title: "STJ / STF · Analista e Técnico" },
    { id: id(3), career_group: "fiscal", title: "Receita Federal · Auditor e Analista" },
    { id: id(301), career_group: "fiscal", title: "SEFAZ Estadual · Auditor Fiscal" },
    { id: id(302), career_group: "fiscal", title: "ISS Municipal · Auditor Fiscal" },
    { id: id(303), career_group: "fiscal", title: "TCU / CGU · Auditor de Controle" },
    { id: id(304), career_group: "fiscal", title: "AFT · Auditor-Fiscal do Trabalho" },
    { id: id(305), career_group: "fiscal", title: "BACEN / CVM · Analista" },
    { id: id(4), career_group: "geral", title: "INSS · Técnico do Seguro Social" },
    { id: id(401), career_group: "geral", title: "Banco do Brasil · Escriturário" },
    { id: id(402), career_group: "geral", title: "Caixa Econômica Federal" },
    { id: id(403), career_group: "geral", title: "Correios · Agente e Analista" },
    { id: id(404), career_group: "geral", title: "CNU · Bloco Geral e Nível Médio" },
    { id: id(405), career_group: "geral", title: "IBGE e Agências Reguladoras" }
  ];
  const SESSION_KEY = "pg-onboarding-test-session";
  const isOfficialHost = !!document.getElementById("papiragram-official");
  const isResume = new URLSearchParams(window.location?.search || "").get("retomar") === "1";

  let profile = null;
  let interactions = [];
  let comboCount = 0;
  const saved = new Set();
  let activeNodes = [];
  let nodeFsrs = [];
  let inventory = [];
  let dailyStats = {};

  function localDay(d = new Date()) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function saveSession() {
    try {
      if (typeof sessionStorage === "undefined") return;
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({
        profile, interactions, comboCount, saved: [...saved], activeNodes, nodeFsrs, inventory, dailyStats
      }));
    } catch (e) {}
  }

  function loadSession() {
    try {
      if (typeof sessionStorage === "undefined") return false;
      if (isOfficialHost && !isResume) {
        sessionStorage.removeItem(SESSION_KEY);
        return false;
      }
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      profile = data.profile || null;
      interactions = Array.isArray(data.interactions) ? data.interactions : [];
      comboCount = Number(data.comboCount) || 0;
      saved.clear();
      (data.saved || []).forEach(v => saved.add(v));
      activeNodes = Array.isArray(data.activeNodes) ? data.activeNodes : [];
      nodeFsrs = Array.isArray(data.nodeFsrs) ? data.nodeFsrs : [];
      inventory = Array.isArray(data.inventory) ? data.inventory : [];
      dailyStats = data.dailyStats && typeof data.dailyStats === "object" ? data.dailyStats : {};
      return !!profile;
    } catch (e) {
      return false;
    }
  }

  function login() {
    profile = {
      user_id: id(5), display_name: "Concurseiro Teste", is_pro: false,
      lifetime_questions_count: 0, trial_questions_limit: 10,
      streak_count: 1, coins: 120, total_xp: 0, weekly_xp: 0,
      daily_goal: 15, freeze_fragments: 1, streak_freeze_count: 1,
      double_xp_until: null, last_vault_opened_date: null,
      equipped_frame: null, equipped_title: null, equipped_badge: null,
      unlocked_badges: []
    };
    interactions = [];
    comboCount = 0;
    saved.clear();
    activeNodes = [];
    nodeFsrs = [];
    inventory = [];
    dailyStats = {};
    saveSession();
    document.dispatchEvent(new CustomEvent("mh-auth-changed"));
  }

  function renderLogin(article) {
    const form = element("form", null, "pg-official-form");
    const hint = element("p", null, "pg-test-hint");
    hint.append(
      document.createTextNode("Acesso local: "),
      element("strong", "teste@papiro.test"),
      document.createTextNode(" · senha "),
      element("strong", "teste123")
    );
    const emailLabel = element("label", "E-mail", "pg-official-field");
    const email = element("input", null, "mh-input");
    email.type = "email";
    email.required = true;
    email.placeholder = "teste@papiro.test";
    email.autocomplete = "off";
    emailLabel.append(email);
    const passLabel = element("label", "Senha", "pg-official-field");
    const pass = element("input", null, "mh-input");
    pass.type = "password";
    pass.required = true;
    pass.placeholder = "teste123";
    pass.autocomplete = "off";
    passLabel.append(pass);
    const submit = element("button", "Entrar no teste", "ig-demo-btn");
    submit.type = "submit";
    const quick = element("button", "Preencher e entrar rápido", "pg-empty-link");
    quick.type = "button";
    quick.addEventListener("click", () => {
      email.value = "teste@papiro.test";
      pass.value = "teste123";
      login();
    });
    const status = element("p", null, "pg-form-status");
    status.setAttribute("role", "status");
    form.append(hint, emailLabel, passLabel, submit, quick, status);
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (email.value.trim().toLowerCase() !== "teste@papiro.test" || pass.value !== "teste123") {
        status.textContent = "Confira o e-mail e a senha de teste.";
        return;
      }
      login();
    });
    article.append(form);
  }

  async function getProfile() {
    if (!profile) throw Object.assign(new Error("Entre no teste."), { code: "AUTH_REQUIRED" });
    return { ...profile };
  }

  function references() {
    return steps.map(step => ({
      step_order: step.step_order, is_trap: step.is_trap, card_id: step.card.id,
      reinforcement_card_id: step.reinforcement_card?.id, bonus_card_id: step.bonus_card?.id
    }));
  }

  const testBank = window.mhPapiragramTestBank || { disciplines: {}, topics: {}, taxonomyNodes: [], cards: [] };
  const taxonomyNodes = testBank.taxonomyNodes;
  const leafTopicNodes = taxonomyNodes.filter(node => node.parent_id !== null).map(node => ({ node_id: node.id }));
  const proCards = testBank.cards;
  const storeItems = [
    { id: id(901), code: "streak_freeze", name: "Escudo de Ofensiva", description: "Protege sua ofensiva em dias corridos sem perder a chama.", price_coins: 120, category: "protecao", slot: null, max_quantity: 2, is_active: true },
    { id: id(902), code: "double_xp_15m", name: "Turbo 2x XP (15 min)", description: "Dobra o XP das próximas questões por 15 minutos.", price_coins: 80, category: "boost", slot: null, max_quantity: 3, is_active: true },
    { id: id(903), code: "frame_gold", name: "Moldura Dourada", description: "Destaca seu avatar nas Ligas Mensais.", price_coins: 150, category: "cosmetico", slot: "frame", max_quantity: 1, is_active: true },
    { id: id(904), code: "title_concurseiro_raiz", name: "Título: Concurseiro Raiz", description: "Exibe o título no ranking das Ligas.", price_coins: 90, category: "cosmetico", slot: "title", max_quantity: 1, is_active: true },
    { id: id(905), code: "title_terror_banca", name: "Título: Terror da Banca", description: "Mostra que você não cai mais em casca de banana.", price_coins: 180, category: "cosmetico", slot: "title", max_quantity: 1, is_active: true }
  ];
  const leaguesList = [
    { id: id(950), name: "Liga Bronze · Turma Piloto", tier_level: 1 },
    { id: id(951), name: "Liga Prata · Foco Total", tier_level: 2 },
    { id: id(952), name: "Liga Ouro · Rumo à Posse", tier_level: 3 }
  ];

  function seedShowcaseSession() {
    profile = {
      user_id: id(5), display_name: "Você · QAP", is_pro: true,
      active_exam_template_id: exams[0].id, career_group: "policial",
      lifetime_questions_count: 68, trial_questions_limit: 10,
      streak_count: 6, best_streak: 12, coins: 340, total_xp: 480, weekly_xp: 260,
      daily_goal: 15, freeze_fragments: 2, streak_freeze_count: 1,
      double_xp_until: null, last_vault_opened_date: null,
      equipped_frame: null, equipped_title: "title_concurseiro_raiz", equipped_badge: "Mão na Massa",
      unlocked_badges: ["Tá Pago I", "Mão na Massa II", "Sem Piedade II", "Pasta Secreta I", "Alvorada"]
    };
    saved.clear();
    proCards.slice(0, 4).forEach(c => { if (c?.id) saved.add(c.id); });
    const T = testBank.topics || {};
    const D = testBank.disciplines || {};
    nodeFsrs = [
      T.crase && { node_id: T.crase, discipline_id: D.port, focus_state: "mastered", lapses: 0 },
      T.fundamentais && { node_id: T.fundamentais, discipline_id: D.const, focus_state: "mastered", lapses: 0 },
      T.atos && { node_id: T.atos, discipline_id: D.adm, focus_state: "active", lapses: 1 },
      T.poderes && { node_id: T.poderes, discipline_id: D.adm, focus_state: "active", lapses: 0 },
      T.inquerito && { node_id: T.inquerito, discipline_id: D.procpenal, focus_state: "active", lapses: 0 },
      T.excludentes && { node_id: T.excludentes, discipline_id: D.penal, focus_state: "active", lapses: 1 },
      T.virgula && { node_id: T.virgula, discipline_id: D.port, focus_state: "active", lapses: 3, needs_sandwich_reinforcement: true },
      T.logica && { node_id: T.logica, discipline_id: D.rlm, focus_state: "active", lapses: 2 }
    ].filter(Boolean);
    activeNodes = leafTopicNodes.map(n => ({ ...n }));
    interactions = [
      { card_id: proCards[0]?.id, discipline_id: D.port, node_id: T.crase, is_correct: true },
      { card_id: proCards[9]?.id, discipline_id: D.port, node_id: T.virgula, is_correct: false },
      { card_id: proCards[10]?.id, discipline_id: D.port, node_id: T.virgula, is_correct: false },
      { card_id: proCards[11]?.id, discipline_id: D.port, node_id: T.virgula, is_correct: false },
      { card_id: proCards[25]?.id, discipline_id: D.const, node_id: T.fundamentais, is_correct: true },
      { card_id: proCards[26]?.id, discipline_id: D.const, node_id: T.fundamentais, is_correct: true },
      { card_id: proCards[50]?.id, discipline_id: D.adm, node_id: T.atos, is_correct: true },
      { card_id: proCards[51]?.id, discipline_id: D.adm, node_id: T.atos, is_correct: false },
      { card_id: proCards[75]?.id, discipline_id: D.procpenal, node_id: T.inquerito, is_correct: true },
      { card_id: proCards[81]?.id, discipline_id: D.penal, node_id: T.excludentes, is_correct: true },
      { card_id: proCards[88]?.id, discipline_id: D.rlm, node_id: T.logica, is_correct: true },
      { card_id: proCards[89]?.id, discipline_id: D.rlm, node_id: T.logica, is_correct: false }
    ].filter(r => r.card_id);
    dailyStats = {};
    const now = new Date();
    const pattern = [6, 12, 0, 15, 10, 8, 18, 0, 11, 14, 9, 16, 12, 10];
    for (let i = 0; i < pattern.length; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const ans = pattern[i];
      if (!ans) continue;
      dailyStats[localDay(d)] = {
        main_answered: Math.max(1, Math.round(ans * 0.7)),
        main_correct: Math.max(1, Math.round(ans * 0.55)),
        explore_answered: Math.floor(ans * 0.3),
        explore_correct: Math.floor(ans * 0.25)
      };
    }
    inventory = [{ item_id: id(904), quantity: 1, slot: "title", is_equipped: true }];
    saveSession();
  }

  if (!loadSession() && !isOfficialHost) {
    seedShowcaseSession();
  }

  async function submitCardAnswer(input) {
    const allCards = [...cards, ...proCards];
    const card = allCards.find(item => item.id === input.cardId);
    if (!card) return { success: false, error: "Card fora da trilha de teste." };
    const question = card.card_type === "question";
    const isOnboardingStep = cards.some(item => item.id === card.id);
    if (!profile.is_pro && isOnboardingStep && question && profile.lifetime_questions_count >= profile.trial_questions_limit) {
      return { success: false, code: "TRIAL_LIMIT_REACHED" };
    }
    const alreadyConsumed = interactions.some(row => row.card_id === card.id);
    if (isOnboardingStep && question && alreadyConsumed) return { success: false, code: "DUPLICATE_SUBMISSION" };
    let brokenCombo = false;
    if (question) {
      profile.lifetime_questions_count++;
      const today = localDay();
      const dayRow = dailyStats[today] || { main_answered: 0, main_correct: 0, explore_answered: 0, explore_correct: 0 };
      if (input.feedSource === "explore") {
        dayRow.explore_answered++;
        if (input.isCorrect) dayRow.explore_correct++;
      } else {
        dayRow.main_answered++;
        if (input.isCorrect) dayRow.main_correct++;
      }
      dailyStats[today] = dayRow;
      if (input.isCorrect) {
        comboCount++;
      } else {
        brokenCombo = comboCount >= 5;
        comboCount = 0;
      }
    }
    const baseXp = input.feedSource === "explore" ? 2 : 10;
    const mult = profile.double_xp_until && Date.parse(profile.double_xp_until) > Date.now() ? 2 : 1;
    const xp = (alreadyConsumed ? 0 : (question ? (input.isCorrect ? baseXp : 0) : (card.card_type === "poll" ? 2 : 3))) * mult;
    profile.total_xp += xp;
    profile.weekly_xp = (profile.weekly_xp || 0) + xp;
    if (!alreadyConsumed || (!isOnboardingStep && question)) interactions.unshift({
      card_id: card.id,
      discipline_id: card.discipline_id || null,
      node_id: card.primary_node_id || null,
      is_correct: input.isCorrect ?? null,
      selected_option: input.optionId ?? null,
      feed_source: input.feedSource ?? null,
      answered_at: new Date().toISOString()
    });
    saveSession();
    return { success: true, ...profile, xp_awarded: xp, combo: comboCount, broken_combo: brokenCombo,
      already_consumed: alreadyConsumed,
      trial_completed: !profile.is_pro && profile.lifetime_questions_count >= profile.trial_questions_limit };
  }

  function activatePro() {
    if (profile) {
      profile.is_pro = true;
      saveSession();
    }
    return profile ? { ...profile } : null;
  }

  function matchesExploreMode(card, mode) {
    if (mode === "saved") return saved.has(card.id);
    if (mode === "errors") {
      const latest = interactions.find(row => row.card_id === card.id);
      return card.card_type === "question" && latest?.is_correct === false;
    }
    if (mode === "light_review") {
      return card.card_type === "carousel" || card.card_type === "short_post" || card.card_type === "photo_post";
    }
    return true;
  }

  function buildDashboard(days = 30) {
    if (!profile) throw Object.assign(new Error("Entre no teste."), { code: "AUTH_REQUIRED" });
    const meta = window.mhSync?.readPapiragramMeta ? window.mhSync.readPapiragramMeta() : { unlocked: {} };
    const unlockedNames = Object.keys(meta.unlocked || {});
    const today = new Date();
    const heatmap = [];
    for (let i = 59; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = localDay(d);
      const row = dailyStats[key] || { main_answered: 0, explore_answered: 0 };
      const q = (row.main_answered || 0) + (row.explore_answered || 0);
      const level = q >= 15 ? 4 : q >= 10 ? 3 : q >= 5 ? 2 : q >= 1 ? 1 : 0;
      heatmap.push({ date: key, questions: q, level });
    }
    const timeline_series = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = localDay(d);
      const row = dailyStats[key] || { main_answered: 0, main_correct: 0, explore_answered: 0 };
      timeline_series.push({ date: key, ...row });
    }
    const totalNodes = leafTopicNodes.length;
    const seenIds = new Set(interactions.map(r => r.node_id).filter(Boolean));
    const consolidated = nodeFsrs.filter(r => r.focus_state === "mastered").length;
    const critical = nodeFsrs.filter(r => (r.lapses || 0) > 0 && r.focus_state !== "mastered").length;
    const focusWindow = Math.max(0, Math.min(totalNodes - consolidated - critical, activeNodes.length));
    const unseen = Math.max(0, totalNodes - consolidated - critical - focusWindow);
    const disciplines = taxonomyNodes.filter(n => n.parent_id === null);
    const discipline_radar = disciplines.map(disc => {
      const discTopics = taxonomyNodes.filter(n => n.parent_id === disc.id);
      const discAnswers = interactions.filter(r => r.discipline_id === disc.id && r.is_correct != null);
      const hits = discAnswers.filter(r => r.is_correct).length;
      return {
        id: disc.id,
        name: disc.name,
        answered: discAnswers.length,
        accuracy_pct: discAnswers.length ? Math.round((hits * 100) / discAnswers.length) : 0,
        consolidated_nodes: nodeFsrs.filter(r => r.discipline_id === disc.id && r.focus_state === "mastered").length,
        total_nodes: discTopics.length
      };
    });
    const wrongByNode = new Map();
    interactions.forEach(r => {
      if (r.node_id && r.is_correct === false) wrongByNode.set(r.node_id, (wrongByNode.get(r.node_id) || 0) + 1);
    });
    let bottleneck = null;
    for (const [nodeId, lapses] of wrongByNode.entries()) {
      if (!bottleneck || lapses > bottleneck.lapses) {
        const node = taxonomyNodes.find(n => n.id === nodeId);
        const disc = node ? taxonomyNodes.find(n => n.id === node.parent_id) : null;
        if (node) bottleneck = { node_id: node.id, node_name: node.name, discipline_name: disc?.name || "", lapses };
      }
    }
    const streak = Math.max(profile.streak_count || 0, seenIds.size ? 1 : 0);
    return {
      success: true,
      is_pro: !!profile.is_pro,
      summary: {
        streak_count: streak,
        freeze_fragments: profile.freeze_fragments || 0,
        streak_freeze_count: profile.streak_freeze_count || 0,
        lifetime_questions: profile.lifetime_questions_count || 0,
        is_calibrating: !profile.is_pro && (profile.lifetime_questions_count || 0) < 10,
        unlocked_badges: [...new Set([...(profile.unlocked_badges || []), ...unlockedNames])],
        equipped_badge: profile.equipped_badge || null
      },
      heatmap: profile.is_pro ? heatmap : null,
      timeline_series: profile.is_pro ? timeline_series : null,
      edital_thermometer: profile.is_pro ? { total_nodes: totalNodes, consolidated, focus_window: focusWindow, critical, unseen } : null,
      sandwich_index: profile.is_pro ? { total_evaluated: wrongByNode.size, recoveries: Math.max(0, wrongByNode.size), recovery_rate_pct: wrongByNode.size ? 100 : 0 } : null,
      discipline_radar: profile.is_pro ? discipline_radar : null,
      bottleneck: profile.is_pro ? bottleneck : null
    };
  }

  function buildSnapshot(days = 84) {
    const dash = buildDashboard(days);
    const totalAnswered = Number(dash.summary?.lifetime_questions || 0);
    const dailySeries = (dash.heatmap || []).map(h => ({
      date: h.date,
      questions_answered: Number(h.questions_answered || 0),
      questions_correct: Math.round(Number(h.questions_answered || 0) * 0.78)
    }));
    const disciplines = (dash.discipline_radar || []).map((d, dIdx) => {
      const discId = d.id || d.discipline_id;
      return {
        id: discId,
        discipline_id: discId,
        name: d.name,
        total_cards: 18,
        topics: taxonomyNodes
          .filter(n => n.parent_id === discId)
          .slice(0, 4)
          .map((n, idx) => ({
            node_id: n.id,
            title: n.name,
            priority_tier: idx === 0 ? "P1" : "P2",
            proficiency_level: dIdx === 0 && idx === 0 ? "dominado" : (idx === 0 ? "consolidacao" : "descoberta"),
            attempts: dIdx === 0 && idx === 0 ? 18 : (idx === 0 ? 10 : 3),
            distinct_days: dIdx === 0 && idx === 0 ? 3 : (idx === 0 ? 2 : 1),
            unique_seen: idx === 0 ? 6 : 3,
            total_cards: 9,
            recent_accuracy_pct: d.accuracy_pct || 82,
            is_at_risk: (d.accuracy_pct || 75) < 65,
            needs_review: false
          }))
      };
    });
    const profCounts = { novo: 0, descoberta: 0, consolidacao: 0, dominado: 0, perito: 0 };
    for (const d of disciplines) {
      for (const t of d.topics) {
        if (profCounts[t.proficiency_level] !== undefined) profCounts[t.proficiency_level] += 1;
      }
    }
    return {
      success: true,
      edital_overview: {
        template_id: profile?.active_exam_template_id || null,
        template_title: "Meu Ciclo de Matérias",
        total_topics: disciplines.reduce((a, d) => a + d.topics.length, 0),
        proficiency_counts: profCounts,
        p1_alerts: 1
      },
      summary: {
        ...dash.summary,
        total_answered: totalAnswered,
        total_xp: profile?.total_xp || 480,
        best_streak: profile?.best_streak || Math.max(12, dash.summary?.streak_count || 0),
        sprint_best: 11,
        curator_fixed_count: 1,
        saved_count: saved.size,
        accuracy_pct: 78,
        accuracy_delta_pp: 4.5,
        active_days: dailySeries.filter(d => d.questions_answered > 0).length
      },
      daily_series: dailySeries,
      speed_profile: {
        fast: { count: 12, accuracy_pct: 66 },
        ideal: { count: 38, accuracy_pct: 84 },
        slow: { count: 8, accuracy_pct: 62 }
      },
      disciplines,
      blind_spots: disciplines.flatMap(d => d.topics).slice(0, 3),
      retention: {
        error_notebook: { resolved_count: 4, total_logged: 6, recovery_rate_pct: 66.7 },
        sandwich_protocol: {
          after_carousel_count: 8,
          without_carousel_count: 14,
          after_carousel_accuracy_pct: 87.5,
          without_carousel_accuracy_pct: 71.4,
          lift_pp: 16.1
        }
      }
    };
  }

  window.mhPapiragramApi = Object.freeze({
    ensureProfile: getProfile, getProfile,
    listExamTemplates: async () => exams,
    setCareerGroup: async career => { profile.career_group = career; saveSession(); },
    updateOnboardingPreferences: async ({ examTemplateId, dailyGoal }) => {
      profile.active_exam_template_id = examTemplateId;
      profile.daily_goal = dailyGoal;
      saveSession();
      return { success: true, active_exam_template_id: examTemplateId, daily_goal: dailyGoal };
    },
    getOnboardingSequence: async () => ({
      success: true, is_onboarding_active: !profile.is_pro && profile.lifetime_questions_count < profile.trial_questions_limit,
      lifetime_questions_count: profile.lifetime_questions_count, trial_questions_limit: profile.trial_questions_limit,
      steps: steps.map(step => ({ ...step, already_answered: interactions.some(row => row.card_id === step.card.id) }))
    }),
    listOnboardingReferences: async () => references(),
    submitCardAnswer,
    listCardInteractions: async ({ cardId, cardIds } = {}) => interactions.filter(row =>
      (!cardId || row.card_id === cardId) && (!cardIds || cardIds.includes(row.card_id))),
    listTaxonomyNodes: async ({ offset = 0 } = {}) => offset ? [] : taxonomyNodes,
    listExamTemplateNodes: async ({ offset = 0 } = {}) => offset ? [] : leafTopicNodes,
    listActiveNodes: async ({ offset = 0 } = {}) => offset ? [] : activeNodes,
    addActiveNodes: async nodes => {
      for (const n of nodes) if (!activeNodes.some(a => a.node_id === n.node_id)) activeNodes.push({ ...n });
      saveSession();
    },
    listNodeFsrs: async ({ offset = 0 } = {}) => offset ? [] : nodeFsrs,
    upsertNodeFsrs: async row => {
      const idx = nodeFsrs.findIndex(item => item.node_id === row.node_id);
      if (idx >= 0) nodeFsrs[idx] = { ...nodeFsrs[idx], ...row };
      else nodeFsrs.push({ ...row });
      saveSession();
    },
    listApprovedCards: async ({ disciplineId, nodeId, cardType, difficultyTier, limit = 20, offset = 0 } = {}) => {
      const filtered = proCards.filter(card =>
        (!disciplineId || card.discipline_id === disciplineId) &&
        (!nodeId || card.primary_node_id === nodeId) &&
        (!cardType || card.card_type === cardType) &&
        (!difficultyTier || card.difficulty_tier === difficultyTier));
      return filtered.slice(offset, offset + limit);
    },
    getFocusCatalogCounts: async () => {
      const map = new Map();
      for (const card of proCards) {
        const ids = new Set([card.primary_node_id, ...(card.secondary_node_ids || [])].filter(Boolean));
        for (const nid of ids) {
          const entry = map.get(nid) || { node_id: nid, card_count: 0, question_count: 0 };
          entry.card_count += 1;
          if (card.card_type === "question") entry.question_count += 1;
          map.set(nid, entry);
        }
      }
      return { success: true, counts: [...map.values()] };
    },
    searchFocusCards: async ({ query = "", nodeId = null, limit = 40, offset = 0 } = {}) => {
      const topicMap = new Map(taxonomyNodes.map(n => [n.id, n]));
      const filterFn = window.Papiragram?.feedEngine?.filterCardsByFocus;
      const pool = typeof filterFn === "function"
        ? filterFn(proCards, { nodeId, query, topicMap })
        : proCards.filter(c => !nodeId || c.primary_node_id === nodeId);
      const items = pool.slice(offset, offset + limit);
      return { success: true, items, cards: items, has_more: offset + limit < pool.length };
    },
    listForYouQuestionsSince: async since => interactions.filter(row =>
      row.feed_source === "for_you" && row.is_correct != null && (!since || row.answered_at >= since)),
    listSavedCards: async ({ cardId }) => saved.has(cardId) ? [{ card_id: cardId }] : [],
    setCardSaved: async (cardId, value) => { if (value) saved.add(cardId); else saved.delete(cardId); saveSession(); },
    getExploreFeed: async ({ mode = "browse", disciplineId, nodeId, disciplineIds = [], nodeIds = [], difficultyTier, bancas = [], excludeIds = [], limit = 20, offset = 0 } = {}) => {
      if (!profile?.is_pro) return { success: false, code: "PRO_REQUIRED" };
      const nodeSet = new Set([...(Array.isArray(nodeIds) ? nodeIds : []), ...(nodeId ? [nodeId] : [])].filter(Boolean));
      const discSet = new Set([...(Array.isArray(disciplineIds) ? disciplineIds : []), ...(disciplineId ? [disciplineId] : [])].filter(Boolean));
      const normBoard = v => {
        const clean = String(v || "").trim().toUpperCase();
        return clean === "CESPE" ? "CEBRASPE" : clean;
      };
      const boardSet = new Set((Array.isArray(bancas) ? bancas : []).map(normBoard).filter(Boolean));
      const excludeSet = new Set((Array.isArray(excludeIds) ? excludeIds : []).filter(Boolean));
      let pool = proCards.filter(card => {
        if (excludeSet.has(card.id)) return false;
        if (boardSet.size && !boardSet.has(normBoard(card.content_payload?.banca))) return false;
        if (difficultyTier && card.difficulty_tier !== difficultyTier) return false;
        if (!matchesExploreMode(card, mode)) return false;
        if (nodeSet.size && discSet.size) {
          return nodeSet.has(card.primary_node_id) || discSet.has(card.discipline_id);
        }
        if (nodeSet.size) return nodeSet.has(card.primary_node_id);
        if (discSet.size) return discSet.has(card.discipline_id);
        return true;
      });
      if (nodeSet.size > 1 || discSet.size > 1) {
        const buckets = new Map();
        for (const card of pool) {
          const key = card.primary_node_id || card.discipline_id || "all";
          if (!buckets.has(key)) buckets.set(key, []);
          buckets.get(key).push(card);
        }
        const mixed = [];
        const lists = [...buckets.values()];
        let idx = 0;
        while (mixed.length < pool.length) {
          let added = false;
          for (const arr of lists) {
            if (idx < arr.length) { mixed.push(arr[idx]); added = true; }
          }
          if (!added) break;
          idx++;
        }
        pool = mixed;
      }
      const sliceStart = excludeSet.size ? 0 : offset;
      const items = pool.slice(sliceStart, sliceStart + limit);
      const emptyNotices = {
        saved: "Você ainda não salvou nenhum card com esses filtros.",
        errors: "Nenhum erro registrado com esses filtros. Boa!",
        light_review: "Nenhum resumo visual ou dica com esses filtros."
      };
      return {
        success: true,
        mode,
        count: pool.length,
        items,
        pagination: { has_more: pool.length > sliceStart + items.length },
        notice: pool.length ? null : (emptyNotices[mode] || "Nenhum card com esses filtros.")
      };
    },
    getUserAnalyticsDashboard: async ({ days = 30 } = {}) => buildDashboard(days),
    getUserAnalyticsSnapshot: async ({ days = 84 } = {}) => buildSnapshot(days),
    listStoreItems: async () => storeItems,
    listInventory: async () => inventory,
    purchaseStoreItem: async code => {
      if (!profile) return { success: false, error: "Usuário não autenticado." };
      const item = storeItems.find(entry => entry.code === code);
      if (!item) return { success: false, error: "Item indisponível." };
      const existing = inventory.find(entry => entry.item_id === item.id);
      if (existing && existing.quantity >= item.max_quantity) return { success: false, error: "Limite máximo atingido." };
      if ((profile.coins || 0) < item.price_coins) return { success: false, error: "Moedas insuficientes." };
      profile.coins -= item.price_coins;
      if (existing) existing.quantity++;
      else inventory.push({ item_id: item.id, quantity: 1, slot: item.slot, is_equipped: false });
      if (code === "streak_freeze") profile.streak_freeze_count = (profile.streak_freeze_count || 0) + 1;
      if (code === "double_xp_15m") profile.double_xp_until = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      saveSession();
      return { success: true, item_code: code, remaining_coins: profile.coins };
    },
    equipCosmetic: async item => {
      if (!profile) throw Object.assign(new Error("Entre no teste."), { code: "AUTH_REQUIRED" });
      inventory.forEach(entry => {
        if (entry.slot === item.slot) entry.is_equipped = entry.item_id === item.id;
      });
      if (item.slot === "frame") profile.equipped_frame = item.code;
      if (item.slot === "title") profile.equipped_title = item.code;
      saveSession();
    },
    openPapiroVault: async () => {
      if (!profile) throw Object.assign(new Error("Entre no teste."), { code: "AUTH_REQUIRED" });
      profile.last_vault_opened_date = localDay();
      profile.coins = (profile.coins || 0) + 35;
      saveSession();
      return { reward_type: "coins", amount: 35 };
    },
    listLeagues: async () => leaguesList,
    listLeagueMemberships: async () => [{ league_id: leaguesList[0].id, tier_level: 1 }],
    listLeagueLeaderboard: async ({ leagueId, offset = 0 } = {}) => {
      if (!profile || offset > 0) return [];
      const boost = leagueId === id(952) ? 400 : leagueId === id(951) ? 180 : 0;
      const rows = [
        { user_id: profile.user_id, display_name: profile.display_name, weekly_xp: profile.weekly_xp || profile.total_xp || 260, is_private: false, equipped_frame: profile.equipped_frame, equipped_title: profile.equipped_title, equipped_badge: profile.equipped_badge },
        { user_id: id(961), display_name: "Ana · Rumo à PF", weekly_xp: 410 + boost, is_private: false, equipped_frame: "frame_gold", equipped_title: "title_terror_banca", equipped_badge: "Sem Piedade IV" },
        { user_id: id(962), display_name: "Lucas · TRT 2ª", weekly_xp: 335 + boost, is_private: false, equipped_frame: "frame_gold", equipped_title: "title_concurseiro_raiz" },
        { user_id: id(963), display_name: "Mariana · PRF", weekly_xp: 290 + boost, is_private: false, equipped_frame: null, equipped_title: "title_terror_banca" },
        { user_id: id(964), display_name: "Bruno · Receita", weekly_xp: 215 + boost, is_private: false, equipped_frame: null, equipped_title: "title_concurseiro_raiz" },
        { user_id: id(965), display_name: "Camila · TJ-SP", weekly_xp: 175 + boost, is_private: false, equipped_frame: null, equipped_title: null },
        { user_id: id(966), display_name: "Participante", weekly_xp: 140 + boost, is_private: true },
        { user_id: id(967), display_name: "Rafael · PC-DF", weekly_xp: 95 + boost, is_private: false, equipped_frame: null, equipped_title: null }
      ];
      return rows.sort((a, b) => b.weekly_xp - a.weekly_xp);
    },
    startMockExam: async ({ mode = "edital", quantity = 10, criterion = "standard", disciplines = [] } = {}) => {
      if (!profile) throw Object.assign(new Error("Entre no teste."), { code: "AUTH_REQUIRED" });
      const discSet = new Set(disciplines);
      let pool = proCards.filter(c => c.card_type === "question");
      if (mode === "disciplines" && discSet.size) {
        pool = pool.filter(c => discSet.has(c.discipline_id));
      }
      const questions = pool.slice(0, Math.min(quantity, pool.length)).map(c => ({
        id: c.id,
        discipline_id: c.discipline_id,
        primary_node_id: c.primary_node_id,
        difficulty_tier: c.difficulty_tier,
        ...(c.content_payload || {})
      }));
      if (!questions.length) return { success: false, code: "NO_QUESTIONS" };
      return {
        success: true,
        exam_id: id(800 + Date.now() % 1000),
        mode,
        criterion,
        questions
      };
    },
    finishMockExam: async ({ examId, answers = [], elapsedMs = 0, criterion = "standard" } = {}) => {
      const scored = window.Papiragram?.examEngine?.score
        ? window.Papiragram.examEngine.score(
            answers.map(a => ({ is_correct: a.is_correct, blank: a.option_id == null })),
            criterion
          )
        : { correct: 0, wrong: 0, blank: answers.length, net_score: 0, utilization_pct: 0 };
      const record = {
        id: examId || id(801),
        mode: "edital",
        criterion,
        total: answers.length,
        finished_at: new Date().toISOString(),
        elapsed_ms: elapsedMs,
        ...scored
      };
      return { success: true, ...record };
    },
    getMockExamHistory: async () => [],
    getMockExamReport: async () => ({ success: false }),
    getApprovedCardById: async cardId => {
      const allCards = [...proCards, ...(steps.flatMap(s => [s.card, s.reinforcement_card, s.bonus_card]).filter(Boolean))];
      const found = allCards.find(c => c.id === cardId) || null;
      if (!found) return null;
      const disc = taxonomyNodes.find(n => n.id === found.discipline_id);
      const topic = taxonomyNodes.find(n => n.id === found.primary_node_id);
      return {
        ...found,
        _disciplineName: disc?.name || null,
        _disciplineSlug: disc?.slug || null,
        _topicName: topic?.name || null
      };
    },
    listGuestMiniSeriesQuestions: async ({ disciplineId = null, nodeId = null, excludeId = null, limit = 3 } = {}) => {
      const pool = proCards.filter(c => c.card_type === "question" && c.id !== excludeId);
      const byNode = nodeId ? pool.filter(c => c.primary_node_id === nodeId) : [];
      const byDisc = disciplineId ? pool.filter(c => c.discipline_id === disciplineId && !byNode.some(x => x.id === c.id)) : [];
      const merged = (byNode.length || byDisc.length)
        ? [...byNode, ...byDisc].slice(0, limit)
        : pool.slice(0, limit);
      return merged.map(c => {
        const disc = taxonomyNodes.find(n => n.id === c.discipline_id);
        const topic = taxonomyNodes.find(n => n.id === c.primary_node_id);
        return {
          ...c,
          _disciplineName: disc?.name || null,
          _disciplineSlug: disc?.slug || null,
          _topicName: topic?.name || null
        };
      });
    },
    listNextChallengeQuestion: async ({ disciplineId = null, nodeId = null, excludeId = null } = {}) => {
      const pool = proCards.filter(c => c.card_type === "question" && c.id !== excludeId);
      const exact = pool.filter(c => (nodeId && c.primary_node_id === nodeId) || (disciplineId && c.discipline_id === disciplineId));
      const list = exact.length ? exact : pool;
      return list.length ? list[Math.floor(Math.random() * list.length)] : null;
    }
  });

  window.Papiragram = Object.assign(window.Papiragram || {}, { api: window.mhPapiragramApi });

  window.mhPapiragramAnalytics = Object.freeze({
    load: days => window.mhPapiragramApi.getUserAnalyticsDashboard({ days })
  });

  function exit(event) {
    event.preventDefault();
    try { if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    window.location.assign("reels.html?teste-onboarding=1");
  }

  window.mhPapiragramOnboardingTest = Object.freeze({ renderLogin, exit, activatePro });
  document.addEventListener("papiragram:checkout-requested", event => {
    event.preventDefault();
    document.dispatchEvent(new CustomEvent("papiragram:checkout-demo-paid", { detail: activatePro() }));
  });

  if (!isOfficialHost && typeof document.querySelectorAll === "function") {
    document.querySelectorAll(".pg-community-nav a, a.pg-subpage-back").forEach(link => {
      const rawHref = link.getAttribute("href") || "";
      if (rawHref === "reels.html") link.setAttribute("href", "reels.html?teste-onboarding=1&retomar=1");
      else if (/^(loja|ligas|progresso)\.html$/.test(rawHref)) link.setAttribute("href", rawHref + "?teste-onboarding=1");
    });
  }
})();
