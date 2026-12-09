(function () {
  "use strict";
  if (!window.PAPIRAGRAM_LOCAL_ONBOARDING) return;

  const { element } = window.mhPapiragramUi;
  const normalize = window.mhPapiragramContracts.normalizeApprovedCard;
  const id = n => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
  // Conteúdo da carga universal, usado sem enviar respostas ao Supabase.
  const fixture = [
    [1,"question",{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"A casa é asilo inviolável do indivíduo; contudo, em caso de flagrante delito ou desastre, ou para prestar socorro, é permitido nela ingressar sem o consentimento do morador, a qualquer hora do dia ou da noite.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"C","comentario":"Art. 5º, XI, CF/88. Apenas a determinação judicial exige ingresso durante o dia. Flagrante, desastre e socorro autorizam entrada a qualquer hora.","ponto_chave":"Dia = ordem judicial. Qualquer hora = flagrante, desastre ou socorro."}],
    [2,"question",{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"No trecho 'O candidato passou à revisar o edital diariamente', o emprego do acento indicativo de crase em 'à' está gramaticalmente correto.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"E","comentario":"Crase é proibida antes de verbos (revisar), pois verbos não admitem artigo definido feminino. Forma correta: \"passou a revisar\".","ponto_chave":"Antes de verbo, nunca há crase."}],
    [3,"question",{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"O Poder Judiciário, no exercício de sua função jurisdicional típica, pode revogar ato administrativo discricionário editado pelo Poder Executivo quando verificar que ele se tornou inconveniente ao interesse público.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"E","comentario":"O Judiciário só pode anular atos do Executivo por ilegalidade. A revogação (mérito: conveniência e oportunidade) é privativa da própria Administração que editou o ato.","ponto_chave":"Judiciário anula (ilegalidade), mas nunca revoga ato de outro Poder."}],
    [3,"carousel",{"titulo":"Anulação vs. Revogação em 10 segundos","handle":"@papiro","slides":[{"ordem":1,"titulo":"A pegadinha clássica","corpo":"Anular ≠ Revogar. O Cebraspe troca essas duas palavras o tempo todo para testar os limites do controle judicial."},{"ordem":2,"titulo":"Anulação (Ilegalidade)","corpo":"Ato com vício de lei. Pode ser feita pela Administração ou pelo Judiciário. Efeitos retroativos (ex tunc)."},{"ordem":3,"titulo":"Revogação (Mérito)","corpo":"Ato legal, mas inconveniente. Só a própria Administração faz. O Judiciário nunca revoga ato do Executivo. Efeitos daqui para frente (ex nunc)."}]}],
    [4,"question",{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"A Administração Pública pode anular seus próprios atos quando eivados de vícios que os tornam ilegais, bem como revogá-los, por motivo de conveniência ou oportunidade, respeitados os direitos adquiridos.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"C","comentario":"Redação consolidada na Súmula 473 do STF. Ilegalidade gera anulação; conveniência e oportunidade geram revogação.","ponto_chave":"Súmula 473 STF: ilegalidade → anula; mérito → revoga."}],
    [5,"question",{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"Na frase 'Os servidores aprovados no último concurso nacional, tomaram posse na semana passada', a vírgula empregada é obrigatória para destacar a extensão do sujeito.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"E","comentario":"Regra absoluta: nunca se separa o sujeito do verbo por uma única vírgula, por mais longo que o sujeito seja.","ponto_chave":"Sujeito e verbo nunca se separam por vírgula simples."}],
    [5,"carousel",{"titulo":"3 regras de vírgula que salvam pontos","handle":"@papiro","slides":[{"ordem":1,"titulo":"O que realmente cai","corpo":"Em questões de pontuação, identifique primeiro o SUJEITO, o VERBO e o complemento."},{"ordem":2,"titulo":"Proibição absoluta","corpo":"Nunca separe sujeito do verbo (\"Os agentes, chegaram\") nem verbo do complemento (\"O juiz assinou, a sentença\")."},{"ordem":3,"titulo":"Explicativa vs. Restritiva","corpo":"Com vírgula, refere-se a todos do grupo; sem vírgula, restringe a apenas uma parte. Mudou a vírgula, mudou o sentido."}]}],
    [6,"question",{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"O habeas data é o remédio constitucional adequado para assegurar o conhecimento de informações relativas à pessoa do impetrante constantes de registros ou bancos de dados de entidades governamentais ou de caráter público.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"C","comentario":"Art. 5º, LXXII, da Constituição. O habeas data permite ao impetrante conhecer informações sobre si em registros governamentais ou de caráter público.","ponto_chave":"Habeas data = dados da própria pessoa do impetrante."}],
    [7,"question",{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"A oração 'Devem haver soluções mais rápidas para o problema' respeita a norma-padrão da língua portuguesa quanto à concordância verbal, pois o verbo auxiliar concorda com o termo 'soluções'.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"E","comentario":"O verbo haver no sentido de existir é impessoal e transmite a impessoalidade ao verbo auxiliar. Forma correta: \"Deve haver soluções...\".","ponto_chave":"Em locução com haver (= existir), o verbo auxiliar fica sempre no singular."}],
    [7,"carousel",{"titulo":"O efeito do verbo HAVER em 10 segundos","handle":"@papiro","slides":[{"ordem":1,"titulo":"Verbo impessoal","corpo":"No sentido de existir, haver não tem sujeito e fica travado na 3ª pessoa do singular."},{"ordem":2,"titulo":"Na locução verbal","corpo":"O verbo auxiliar herda a impessoalidade. Errado: \"Podem haver erros\". Certo: \"Pode haver erros\" / \"Deve haver soluções\"."},{"ordem":3,"titulo":"A troca que derruba","corpo":"O verbo EXISTIR é pessoal e vai ao plural normalmente (\"Devem existir soluções\"). Só o haver trava no singular."}]}],
    [8,"question",{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"Em conformidade com a norma-padrão, está correta a concordância verbal na frase 'Pode haver novas alterações no cronograma, mas devem existir avisos prévios'.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"C","comentario":"Pode haver\" permanece no singular (haver impessoal) e \"devem existir\" flexiona no plural concordando com o sujeito \"avisos prévios\".","ponto_chave":"Pode haver (singular) + devem existir (plural)."}],
    [9,"question",{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"O cargo de Ministro de Estado da Defesa é privativo de brasileiro nato, ao passo que o de Presidente do Senado Federal pode ser ocupado por brasileiro naturalizado.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"E","comentario":"Ambos são privativos de brasileiro nato (Art. 12, § 3º, CF/88. mnemônico MP3.COM: Ministro do STF, Presidentes da República/Câmara/Senado, Carreira diplomática, Oficial das Forças Armadas e Ministro da Defesa).","ponto_chave":"MP3.COM = todos privativos de brasileiro nato."}],
    [10,"question",{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"A autoexecutoriedade, atributo do poder de polícia, permite à Administração Pública executar diretamente determinadas decisões administrativas, independentemente de prévia autorização judicial, quando prevista em lei ou em situações de urgência.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"C","comentario":"A autoexecutoriedade dispensa ordem judicial prévia (ex.: interdição de local irregular), mas não está presente em todos os atos. a cobrança forçada de multas, por exemplo, depende de via judicial.","ponto_chave":"Autoexecutoriedade = executa direto, sem autorização judicial prévia (salvo exceções como cobrança de multa)."}]
  ];
  const cards = fixture.map(([step, cardType, payload], index) => ({
    step,
    ...normalize({ id: id(index + 20), status: "aprovado", card_type: cardType, content_payload: payload })
  }));
  const steps = Array.from({ length: 10 }, (_, index) => {
    const step = index + 1;
    const trap = step === 3 || step === 7;
    const carousel = cards.find(card => card.step === step && card.card_type === "carousel") || null;
    return {
      step_order: step, card: cards.find(card => card.step === step && card.card_type === "question"),
      is_trap: trap, trap_accuracy_label: trap ? "Pegadinha vencida de primeira" : null,
      reinforcement_card: trap ? carousel : null, bonus_card: step === 5 ? carousel : null
    };
  });
  const exams = [
    { id: id(1), career_group: "policial", title: "Segurança Pública" },
    { id: id(2), career_group: "tribunais", title: "Tribunais" },
    { id: id(3), career_group: "fiscal", title: "Carreiras Fiscais" },
    { id: id(4), career_group: "geral", title: "Tronco Comum" }
  ];
  let profile = null;
  let interactions = [];
  const saved = new Set();

  function login() {
    profile = {
      user_id: id(5), display_name: "Teste", is_pro: false,
      lifetime_questions_count: 0, trial_questions_limit: 10, lives_count: 5,
      streak_count: 0, coins: 0, total_xp: 0, daily_goal: 15
    };
    interactions = [];
    saved.clear();
    document.dispatchEvent(new CustomEvent("mh-auth-changed"));
  }

  function renderLogin(article) {
    const form = element("form", null, "pg-official-form");
    const emailLabel = element("label", "E-mail", "pg-official-field");
    const email = element("input", null, "mh-input");
    email.type = "email";
    email.required = true;
    email.autocomplete = "off";
    emailLabel.append(email);
    const passLabel = element("label", "Senha", "pg-official-field");
    const pass = element("input", null, "mh-input");
    pass.type = "password";
    pass.required = true;
    pass.autocomplete = "off";
    passLabel.append(pass);
    const submit = element("button", "Entrar no teste", "ig-demo-btn");
    submit.type = "submit";
    const status = element("p");
    status.setAttribute("role", "status");
    form.append(emailLabel, passLabel, submit, status);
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

  async function submitCardAnswer(input) {
    const card = cards.find(item => item.id === input.cardId);
    if (!card || input.feedSource !== "for_you") return { success: false, error: "Card fora da trilha de teste." };
    const question = card.card_type === "question";
    if (question && profile.lifetime_questions_count >= profile.trial_questions_limit) return { success: false, code: "TRIAL_LIMIT_REACHED" };
    if (question && !profile.lives_count) return { success: false, code: "OUT_OF_LIVES" };
    const alreadyConsumed = interactions.some(row => row.card_id === card.id);
    if (question && alreadyConsumed) return { success: false, code: "DUPLICATE_SUBMISSION" };
    if (question) {
      profile.lifetime_questions_count++;
      if (!input.isCorrect) profile.lives_count--;
    }
    const xp = question ? (input.isCorrect ? 10 : 0) : (alreadyConsumed ? 0 : 3);
    profile.total_xp += xp;
    if (!alreadyConsumed) interactions.unshift({
      card_id: card.id, is_correct: input.isCorrect ?? null, selected_option: input.optionId ?? null
    });
    return { success: true, ...profile, xp_awarded: xp, already_consumed: alreadyConsumed,
      trial_completed: profile.lifetime_questions_count >= profile.trial_questions_limit };
  }

  const noRows = async () => [];
  window.mhPapiragramApi = Object.freeze({
    ensureProfile: getProfile, getProfile,
    listExamTemplates: async () => exams,
    setCareerGroup: async career => { profile.career_group = career; },
    updateOnboardingPreferences: async ({ examTemplateId, dailyGoal }) => {
      profile.active_exam_template_id = examTemplateId;
      profile.daily_goal = dailyGoal;
      return { success: true, active_exam_template_id: examTemplateId, daily_goal: dailyGoal };
    },
    getOnboardingSequence: async () => ({
      success: true, is_onboarding_active: true,
      lifetime_questions_count: profile.lifetime_questions_count, trial_questions_limit: profile.trial_questions_limit,
      steps: steps.map(step => ({ ...step, already_answered: interactions.some(row => row.card_id === step.card.id) }))
    }),
    listOnboardingReferences: async () => references(),
    submitCardAnswer,
    listCardInteractions: async ({ cardId, cardIds } = {}) => interactions.filter(row =>
      (!cardId || row.card_id === cardId) && (!cardIds || cardIds.includes(row.card_id))),
    listTaxonomyNodes: noRows, listExamTemplateNodes: noRows, listNodeFsrs: noRows,
    listForYouQuestionsSince: noRows,
    listSavedCards: async ({ cardId }) => saved.has(cardId) ? [{ card_id: cardId }] : [],
    setCardSaved: async (cardId, value) => { if (value) saved.add(cardId); else saved.delete(cardId); },
    getExploreFeed: async () => ({ success: false, code: "PRO_REQUIRED" })
  });

  function exit(event) {
    event.preventDefault();
    window.location.reload();
  }

  window.mhPapiragramOnboardingTest = Object.freeze({ renderLogin, exit });
  const app = document.getElementById("papiragram-official");
  const leave = app.querySelector(".pg-official-bar a");
  leave.textContent = "Sair do teste";
  leave.href = "reels.html?teste-onboarding=1";
  leave.addEventListener("click", exit);
  app.querySelector(".pg-official-links").hidden = true;
})();
