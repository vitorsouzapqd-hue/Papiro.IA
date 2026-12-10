(function () {
  "use strict";

  if (!window.PAPIRAGRAM_LOCAL_ONBOARDING || !window.mhPapiragramContracts) return;

  const normalize = window.mhPapiragramContracts.normalizeApprovedCard;
  const uid = (group, n) => "00000000-0000-4000-" + group + "-" + String(n).padStart(12, "0");

  // 6 Disciplinas (Constitucional, Português e Administrativo reutilizam os UUIDs do seed oficial)
  const D = {
    const: "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    port: "63f6275e-95cb-4cbe-8b97-1f9591477901",
    adm: "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    penal: uid("9001", 4),
    rlm: uid("9001", 5),
    procpenal: uid("9001", 6)
  };

  // 13 Tópicos folha
  const T = {
    crase: uid("9101", 1),
    virgula: uid("9101", 2),
    concordancia: uid("9101", 3),
    fundamentais: uid("9101", 4),
    remedios: uid("9101", 5),
    nacio: uid("9101", 6),
    atos: uid("9101", 7),
    poderes: uid("9101", 8),
    principios: uid("9101", 9),
    inquerito: uid("9101", 10),
    prisoes: uid("9101", 11),
    logica: uid("9101", 12),
    excludentes: uid("9101", 13)
  };

  const taxonomyNodes = [
    { id: D.port, parent_id: null, level: 1, name: "Português", slug: "portugues", handle: "@papiro.portugues", sort_order: 1, is_active: true },
    { id: D.const, parent_id: null, level: 1, name: "Direito Constitucional", slug: "direito-constitucional", handle: "@papiro.constitucional", sort_order: 2, is_active: true },
    { id: D.adm, parent_id: null, level: 1, name: "Direito Administrativo", slug: "direito-administrativo", handle: "@papiro.administrativo", sort_order: 3, is_active: true },
    { id: D.penal, parent_id: null, level: 1, name: "Direito Penal", slug: "direito-penal", handle: "@papiro.penal", sort_order: 4, is_active: true },
    { id: D.procpenal, parent_id: null, level: 1, name: "Direito Processual Penal", slug: "direito-processual-penal", handle: "@papiro.processopenal", sort_order: 5, is_active: true },
    { id: D.rlm, parent_id: null, level: 1, name: "Raciocínio Lógico", slug: "raciocinio-logico", handle: "@papiro.logica", sort_order: 6, is_active: true },
    { id: T.crase, parent_id: D.port, level: 2, name: "Crase", slug: "crase", sort_order: 1, is_active: true },
    { id: T.virgula, parent_id: D.port, level: 2, name: "Pontuação e Vírgula", slug: "pontuacao-virgula", sort_order: 2, is_active: true },
    { id: T.concordancia, parent_id: D.port, level: 2, name: "Concordância Verbal e Nominal", slug: "concordancia", sort_order: 3, is_active: true },
    { id: T.fundamentais, parent_id: D.const, level: 2, name: "Direitos Fundamentais (Art. 5º)", slug: "direitos-fundamentais", sort_order: 1, is_active: true },
    { id: T.remedios, parent_id: D.const, level: 2, name: "Remédios Constitucionais", slug: "remedios-constitucionais", sort_order: 2, is_active: true },
    { id: T.nacio, parent_id: D.const, level: 2, name: "Nacionalidade e Direitos Sociais", slug: "nacionalidade-sociais", sort_order: 3, is_active: true },
    { id: T.atos, parent_id: D.adm, level: 2, name: "Atos Administrativos", slug: "atos-administrativos", sort_order: 1, is_active: true },
    { id: T.poderes, parent_id: D.adm, level: 2, name: "Poderes Administrativos", slug: "poderes-administrativos", sort_order: 2, is_active: true },
    { id: T.principios, parent_id: D.adm, level: 2, name: "Princípios da Administração", slug: "principios-administracao", sort_order: 3, is_active: true },
    { id: T.excludentes, parent_id: D.penal, level: 2, name: "Excludentes de Ilicitude", slug: "excludentes-ilicitude", sort_order: 1, is_active: true },
    { id: T.inquerito, parent_id: D.procpenal, level: 2, name: "Inquérito Policial", slug: "inquerito-policial", sort_order: 1, is_active: true },
    { id: T.prisoes, parent_id: D.procpenal, level: 2, name: "Prisões e Flagrante", slug: "prisoes-flagrante", sort_order: 2, is_active: true },
    { id: T.logica, parent_id: D.rlm, level: 2, name: "Proposições e Equivalências", slug: "proposicoes-equivalencias", sort_order: 1, is_active: true }
  ];

  let seq = 1;
  function card(disciplineId, nodeId, tier, type, payload) {
    return {
      discipline_id: disciplineId,
      primary_node_id: nodeId,
      difficulty_tier: tier,
      card_type: type,
      content_payload: payload,
      raw: normalize({
        id: uid("9200", seq++),
        status: "aprovado",
        discipline_id: disciplineId,
        primary_node_id: nodeId,
        difficulty_tier: tier,
        card_type: type,
        content_payload: payload
      })
    };
  }

  const qCE = (d, n, tier, banca, enunciado, gabarito, comentario, pontoChave, ano = null, orgao = "") =>
    card(d, n, tier, "question", {
      banca, ano, orgao, formato: "certo_errado", enunciado,
      alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }],
      gabarito, comentario, ponto_chave: pontoChave
    });

  const qME = (d, n, tier, banca, enunciado, alts, gabarito, comentario, pontoChave, ano = null, orgao = "") =>
    card(d, n, tier, "question", {
      banca, ano, orgao, formato: "multipla_escolha", enunciado,
      alternativas: alts.map(([id, texto]) => ({ id, texto })),
      gabarito, comentario, ponto_chave: pontoChave
    });

  const car = (d, n, tier, handle, titulo, slides) =>
    card(d, n, tier, "carousel", {
      handle, titulo,
      slides: slides.map(([t, c], i) => ({ ordem: i + 1, titulo: t, corpo: c }))
    });

  const post = (d, n, tier, handle, autor, texto, tag) =>
    card(d, n, tier, "short_post", { handle, autor, texto, tag });

  const poll = (d, n, tier, handle, pergunta, ops, gabarito, explicacao) =>
    card(d, n, tier, "poll", {
      handle, pergunta,
      opcoes: ops.map(([id, texto]) => ({ id, texto })),
      gabarito, explicacao
    });

  const photo = (d, n, handle, titulo, imageUrl, legenda, tag) =>
    card(d, n, "letra_lei", "photo_post", { handle, titulo, image_url: imageUrl, legenda, tag });

  const entries = [
    // ================= PORTUGUÊS · CRASE (9) =================
    qCE(D.port, T.crase, "letra_lei", "Padrão CEBRASPE",
      "Em 'Entreguei o relatório à coordenadora do projeto', o emprego do acento grave é obrigatório.",
      "C", "Quem entrega algo, entrega A alguém (preposição) + A coordenadora (artigo feminino).\n\nPreposição A + artigo A gera CRASE obrigatória.", "Troque por palavra masculina: 'ao coordenador' = crase na certa."),
    qCE(D.port, T.crase, "lei_seca_modificada", "Padrão CEBRASPE",
      "Na frase 'Voltei à casa cedo ontem', o acento indicativo de crase é obrigatório por tratar-se de palavra feminina determinada.",
      "E", "A palavra CASA só admite artigo (e crase) quando vier especificada.\n\n• Sem especificação: 'Voltei a casa'.\n• Especificada: 'Voltei à casa dos meus pais'.", "CASA e TERRA sem adjetivo/especificador não levam crase."),
    qCE(D.port, T.crase, "cebraspe", "Cebraspe",
      "Na oração 'Entreguei a chave à Maria', a retirada do acento grave prejudicaria a correção gramatical do período.",
      "E", "Antes de NOME PRÓPRIO feminino sem especificador, o artigo 'a' é facultativo.\n\nLogo, tanto 'a Maria' quanto 'à Maria' são formas corretas.", "Crase facultativa: nome próprio feminino, pronome possessivo feminino singular e após 'até'.", 2024, "TSE"),
    qME(D.port, T.crase, "fgv", "Padrão FGV",
      "Assinale a alternativa em que o uso do acento indicativo de crase está CORRETO.",
      [["A", "O evento ocorrerá de segunda à sexta-feira no auditório."],
       ["B", "O pagamento será feito à prazo, em três parcelas."],
       ["C", "Serviram um delicioso filé à parmegiana no intervalo."],
       ["D", "Refiro-me à decisões publicadas no último diário."]],
      "C", "Há crase antes de palavra masculina quando fica subentendida a expressão À MODA DE.\n\nErros das demais:\n• A: falta paralelismo ('de segunda a sexta').\n• B: palavra masculina sem 'à moda de'.\n• D: 'a' no singular antes de plural.", "Expressão implícita 'à moda de' autoriza crase antes de masculino."),
    qME(D.port, T.crase, "fgv", "FGV",
      "O atendimento presencial funcionará ____ partir das 8h, com prioridade ____ pessoas idosas e ____ gestantes.",
      [["A", "a / a / a"], ["B", "à / à / à"], ["C", "a / à / a"], ["D", "à / a / à"]],
      "A", "Confira cada lacuna:\n• 'a partir': antes de VERBO, crase proibida.\n• 'pessoas' e 'gestantes': 'a' no singular diante de substantivos no PLURAL repele crase.", "'A' no singular + palavra no plural = só preposição, nunca crase.", 2024, "TRT"),
    qME(D.port, T.crase, "fcc_outras", "Padrão FCC",
      "Em 'Dirigi-me até à diretoria para protocolar o pedido', a ocorrência de crase é classificada como:",
      [["A", "Obrigatória, devido à regência do verbo dirigir-se."],
       ["B", "Proibida, porque 'até' já funciona como preposição."],
       ["C", "Facultativa, por seguir a preposição 'até'."],
       ["D", "Incorreta, pois 'diretoria' rejeita artigo definido."]],
      "C", "Após a preposição ATÉ, o uso da crase antes de substantivo feminino que admite artigo é FACULTATIVO.\n\nTanto 'até a diretoria' quanto 'até à diretoria' estão corretas.", "Após ATÉ + substantivo feminino: crase facultativa."),
    car(D.port, T.crase, "letra_lei", "@papiro.portugues", "Guia Completo da Crase sem Decoreba", [
      ["1. A fórmula real", "Crase não é acento mágico: é FUSÃO.\n\n• Preposição 'a' (exigida pelo verbo ou nome) + Artigo 'a' (aceito pela palavra seguinte) = À.\n• Teste infalível: troque a palavra feminina por uma MASCULINA. Se virar AO, há crase."],
      ["2. Proibições absolutas", "• Antes de VERBO: 'Começou a chover' (nunca 'à chover').\n• 'A' singular + palavra no PLURAL: 'Refiro-me a decisões'.\n• Palavras repetidas: 'cara a cara', 'dia a dia'.\n• Pronomes de tratamento e pessoais: 'Diga a ela', 'Entreguei a Vossa Excelência'."],
      ["3. Casa, Terra e Distância", "Sem especificador, rejeitam artigo e NÃO levam crase:\n• 'Voltei a casa' vs. 'Voltei à casa de meus pais'.\n• 'Os marinheiros desceram a terra' vs. 'à terra natal'.\n• 'A distância de 5 metros' vs. 'À distância de...' (determinada)."],
      ["4. Os 3 casos facultativos", "Memorize o trio onde com ou sem acento está CERTO:\n• Nome próprio feminino: 'Entreguei a/à Ana'.\n• Possessivo feminino singular: 'Falei a/à sua chefe'.\n• Após a preposição ATÉ: 'Fui até a/à porta'."],
      ["5. Como a banca derruba", "• Paralelismo: 'De segunda a sexta' (sem crase) vs. 'Das 8h às 18h' (com artigo nos dois).\n• Locuções femininas: 'à noite', 'à medida que', 'à proporção que' sempre levam crase.\n• À moda de: 'bife à milanesa' leva crase mesmo ocultando 'moda'."]
    ]),
    post(D.port, T.crase, "cebraspe", "@papiro.portugues", "Português Direto",
      "Na dúvida sobre crase antes de cidade ou país?\n\nAplique a regra do VOLTAR:\n• Se volta DA, crase HÁ (Vou à Bahia / Volto da Bahia).\n• Se volta DE, crase PRA QUÊ? (Vou a Brasília / Volto de Brasília).", "Crase · Topônimos"),
    poll(D.port, T.crase, "letra_lei", "@papiro.portugues",
      "Qual frase traz crase FACULTATIVA?",
      [["A", "Entreguei o ofício à minha chefe."], ["B", "O prazo começa a contar hoje."]],
      "A", "Antes de pronome possessivo feminino singular ('minha'), o artigo é facultativo, logo a crase também é."),

    // ================= PORTUGUÊS · VÍRGULA (8) =================
    qCE(D.port, T.virgula, "letra_lei", "Padrão CEBRASPE",
      "Em 'Os analistas aprovados no último concurso federal, assumiram seus cargos ontem', a vírgula empregada é obrigatória devido à extensão do sujeito.",
      "E", "Regra absoluta de pontuação: NÃO se separa o sujeito do seu verbo por uma única vírgula, por mais longo que o sujeito seja.", "Sujeito e verbo nunca se separam por vírgula simples."),
    qCE(D.port, T.virgula, "cebraspe", "Padrão CEBRASPE",
      "No trecho 'Os policiais, que atuavam na fronteira, receberam elogio', a retirada das vírgulas altera o sentido original do período.",
      "C", "A troca altera o valor da oração adjetiva:\n• COM vírgulas (explicativa): TODOS os policiais atuavam na fronteira.\n• SEM vírgulas (restritiva): APENAS PARTE deles atuava lá.", "Vírgula em oração adjetiva: com = todos; sem = apenas alguns."),
    qME(D.port, T.virgula, "fgv", "FGV",
      "Em 'Na manhã de segunda-feira, a equipe iniciou a operação', a vírgula foi empregada para:",
      [["A", "Separar o sujeito composto do predicado verbal."],
       ["B", "Isolar adjunto adverbial deslocado no início da frase."],
       ["C", "Marcar elipse do verbo principal da oração."],
       ["D", "Indicar vocativo dirigido ao leitor."]],
      "B", "'Na manhã de segunda-feira' indica tempo (adjunto adverbial). Deslocado para o início da frase, deve ser isolado por vírgula (obrigatória se longo, facultativa se curto).", "Adjunto adverbial deslocado no início = isolado por vírgula.", 2024, "TJ-SP"),
    qME(D.port, T.virgula, "fgv", "Padrão FGV",
      "Assinale a alternativa cuja pontuação está TOTALMENTE correta conforme a norma-padrão.",
      [["A", "O juiz determinou, que a audiência fosse adiada."],
       ["B", "A testemunha compareceu ao fórum, porém não prestou depoimento."],
       ["C", "Os peritos entregaram, ontem à noite, o laudo ao delegado."],
       ["D", "A servidora, dedicou toda a tarde à revisão dos autos."]],
      "C", "Na alternativa C, as duas vírgulas apenas isolam um adjunto adverbial intercalado ('ontem à noite').\n\nErros das demais:\n• A e D separam verbo do complemento ou sujeito do verbo.\n• B exige vírgula antes de conjunção adversativa ('porém').", "Cuidado com 'mas/porém/contudo': exigem vírgula antes."),
    qME(D.port, T.virgula, "fcc_outras", "Padrão FCC",
      "Em 'O edital exigiu redação; a prova objetiva, apenas questões de múltipla escolha', a vírgula após 'objetiva' indica:",
      [["A", "Separar sujeito de predicado por ênfase estilística."],
       ["B", "Omissão (zeugma) do verbo 'exigiu'."],
       ["C", "Intercalação de aposto explicativo."],
       ["D", "Separação de oração coordenada assindética."]],
      "B", "A vírgula substitui o verbo 'exigiu' já citado na oração anterior (ZEUGMA), evitando repetição desnecessária.", "Vírgula marcando verbo oculto = zeugma (elipse)."),
    car(D.port, T.virgula, "cebraspe", "@papiro.portugues", "Pontuação em Prova: Onde Erra 80% da Galera", [
      ["1. Ordem direta (SVC)", "Na ordem direta (Sujeito + Verbo + Complemento), NUNCA use uma vírgula simples separando:\n• Sujeito do verbo: 'Os agentes aprovados, tomaram posse' (ERRADO).\n• Verbo do complemento: 'O juiz decidiu, que haverá audiência' (ERRADO)."],
      ["2. Regra das duas vírgulas", "Se você enfiar um elemento no meio da ordem direta (adjunto adverbial, aposto ou conjunção deslocada), isole dos DOIS lados:\n• 'O juiz, ontem à tarde, assinou o mandado.'\n• Arrancar só uma vírgula deixa a frase agramatical."],
      ["3. Explicativa vs. Restritiva", "A banca pergunta se 'retirar as vírgulas mantém a correção e o sentido':\n• Mantém a CORREÇÃO gramatical, mas MUDA O SENTIDO!\n• Com vírgula: generaliza (todos do grupo).\n• Sem vírgula: restringe (só uma parte)."],
      ["4. Conjunções que cobram vírgula", "• Adversativas (mas, porém, contudo, todavia): vírgula ANTES obrigatória.\n• Se deslocadas no meio da oração ('O edital, porém, mudou'): DUAS vírgulas.\n• Antes do 'E': só quando os sujeitos das duas orações forem DIFERENTES."]
    ]),
    post(D.port, T.virgula, "letra_lei", "@papiro.portugues", "Português Direto",
      "Vírgula antes do 'E'?\n\nEm regra é proibida, MAS vira permitida/recomendada quando os sujeitos das duas orações forem DIFERENTES:\n'O delegado representou pela prisão, e o juiz decretou na hora.'", "Vírgula antes do E"),
    poll(D.port, T.virgula, "cebraspe", "@papiro.portugues",
      "Na frase 'João, assine a ata', a vírgula isola um:",
      [["A", "Aposto explicativo"], ["B", "Vocativo (chamamento)"]],
      "B", "Quando chamamos ou interpelamos alguém ('João'), temos VOCATIVO, sempre isolado por vírgula."),

    // ================= PORTUGUÊS · CONCORDÂNCIA (8) =================
    qCE(D.port, T.concordancia, "letra_lei", "Padrão CEBRASPE",
      "Na oração 'Podem haver alterações no cronograma do concurso', o verbo auxiliar concorda corretamente no plural com 'alterações'.",
      "E", "HAVER no sentido de existir é IMPESSOAL e transmite a impessoalidade ao verbo auxiliar.\n\nForma correta: 'Pode haver alterações'.", "Haver (= existir) trava o verbo auxiliar no singular."),
    qCE(D.port, T.concordancia, "cebraspe", "Cebraspe",
      "Em 'Faz dez anos que aguardo esse edital, mas já existem novas autorizações', a concordância verbal está inteiramente correta.",
      "C", "Confira os dois verbos:\n• FAZER (tempo decorrido): impessoal, sempre no singular ('Faz dez anos').\n• EXISTIR: pessoal, concorda normalmente com o sujeito ('existem novas autorizações').", "Fazer tempo = singular. Existir = vai ao plural.", 2024, "PF"),
    qCE(D.port, T.concordancia, "lei_seca_modificada", "Padrão CEBRASPE",
      "Na frase 'Precisa-se de novos peritos criminais', o verbo deve permanecer obrigatoriamente na terceira pessoa do singular.",
      "C", "Quando há preposição ('de novos peritos'), o 'SE' é Índice de Indeterminação do Sujeito (IIS).\n\nO verbo fica travado na 3ª pessoa do singular.", "VTI + SE = verbo sempre no singular ('Precisa-se de...')."),
    qME(D.port, T.concordancia, "fgv", "Padrão FGV",
      "Assinale a alternativa que apresenta concordância verbal CORRETA segundo a norma-padrão.",
      [["A", "Aluga-se salas comerciais no centro da cidade."],
       ["B", "Vende-se apartamentos novos próximos ao metrô."],
       ["C", "Publicaram-se hoje os editais de convocação."],
       ["D", "Houveram muitos recursos contra o gabarito preliminar."]],
      "C", "Em 'Publicaram-se os editais', temos Voz Passiva Sintética (VTD + SE): 'os editais' é sujeito paciente no plural, levando o verbo ao plural.\n\nEm A e B faltou flexionar o verbo; em D, 'haver' (= existir) não vai ao plural.", "Teste rápido: 'Os editais foram publicados' = sujeito plural = verbo no plural."),
    qME(D.port, T.concordancia, "fcc_outras", "Padrão FCC",
      "A maioria dos candidatos ____ o edital com antecedência, mas poucos ____ o ritmo até a prova.",
      [["A", "lê / mantém"], ["B", "lêem / mantêm"], ["C", "lê / mantêm"], ["D", "leem / mantém"]],
      "C", "Confira as regras:\n• Partitivo + plural ('A maioria dos candidatos'): aceita singular ('lê') ou plural ('leem').\n• 'Poucos' (plural): exige 'mantêm' com acento circunflexo.", "Verbos ter/vir e derivados (manter, conter): singular = acento agudo (mantém); plural = circunflexo (mantêm)."),
    car(D.port, T.concordancia, "cebraspe", "@papiro.portugues", "Concordância em Prova: SE, Haver e Partitivos", [
      ["1. SE sem preposição (PA)", "Quando o verbo é transitivo direto (sem preposição obrigatória), o 'SE' é Partícula Apassivadora e o termo seguinte é o SUJEITO.\n• Errado: Aluga-se casas.\n• Certo: Alugam-se casas (Casas são alugadas)."],
      ["2. SE com preposição (IIS)", "Se há preposição ('de', 'em', 'a'), NÃO existe sujeito expresso. O verbo trava na 3ª pessoa do singular:\n• Certo: Confia-se em boas equipes.\n• Certo: Precisa-se de peritos."],
      ["3. Impessoais (Haver e Fazer)", "• HAVER (= existir) e FAZER (tempo decorrido) são impessoais e ficam no SINGULAR, contaminando o verbo auxiliar: 'Deve haver vagas', 'Vai fazer dez anos'.\n• EXISTIR e OCORRER são pessoais e concordam no plural: 'Devem existir vagas'."],
      ["4. Expressões partitivas", "Com 'a maioria de', 'grande parte de' + substantivo plural, TANTO singular quanto plural são aceitos pela norma-padrão:\n• 'A maioria dos alunos passou' ou 'passaram'."]
    ]),
    post(D.port, T.concordancia, "letra_lei", "@papiro.portugues", "Português Direto",
      "Concordância nominal clássica:\n\n• 'Anexo' concorda: Seguem ANEXAS as cópias.\n• 'Em anexo' é invariável: Seguem EM ANEXO as cópias.\n• 'Menos' e 'Alerta' NUNCA vão para o plural ou feminino!", "Concordância Nominal"),
    poll(D.port, T.concordancia, "cebraspe", "@papiro.portugues",
      "Qual forma está correta com o verbo HAVER?",
      [["A", "Devem haver soluções rápidas."], ["B", "Deve haver soluções rápidas."]],
      "B", "No sentido de existir, o verbo HAVER é impessoal e mantém o verbo auxiliar no singular."),

    // ================= CONSTITUCIONAL · DIREITOS FUNDAMENTAIS (10) =================
    qCE(D.const, T.fundamentais, "letra_lei", "Padrão CEBRASPE",
      "A casa é asilo inviolável do indivíduo, ninguém nela podendo penetrar sem consentimento do morador, salvo em caso de flagrante delito ou desastre, ou para prestar socorro, ou, durante o dia, por determinação judicial.",
      "C", "Literalidade exata do art. 5º, XI, da Constituição Federal.", "Dia = ordem judicial. Qualquer hora = flagrante, desastre ou socorro."),
    qCE(D.const, T.fundamentais, "lei_seca_modificada", "Padrão CEBRASPE",
      "Em razão da supremacia do interesse público, a autoridade policial pode determinar, por ato próprio, a interceptação de comunicações telefônicas para investigação de crime punido com reclusão.",
      "E", "Art. 5º, XII, CF/88: o sigilo das comunicações telefônicas só pode ser quebrado por ORDEM JUDICIAL (reserva de jurisdição), nunca por delegado ou CPI.", "Interceptação telefônica = só juiz decreta (nem delegado nem CPI)."),
    qCE(D.const, T.fundamentais, "cebraspe", "Cebraspe",
      "No Brasil, a prática do racismo constitui crime inafiançável e imprescritível, sujeito à pena de reclusão, nos termos da lei.",
      "C", "Art. 5º, XLII, da CF/88. Racismo e ação de grupos armados contra a ordem constitucional são crimes INAFÍANÇÁVEIS e IMPRESCRITÍVEIS.", "Guarde RGA: Racismo e Grupos Armados são Inafiançáveis e Imprescritíveis.", 2024, "PF"),
    qCE(D.const, T.fundamentais, "cebraspe", "Padrão CEBRASPE",
      "A liberdade de associação para fins lícitos independe de autorização estatal, mas a dissolução compulsória de associação legalmente constituída pode ser determinada por ato administrativo do Ministério da Justiça.",
      "E", "Art. 5º, XIX, da CF/88: as associações só podem ser compulsoriamente dissolvidas ou ter atividades suspensas por DECISÃO JUDICIAL.\n\nPara dissolução definitiva, exige-se ainda trânsito em julgado.", "Suspensão = decisão judicial. Dissolução = decisão judicial transitada em julgado."),
    qME(D.const, T.fundamentais, "fgv", "FGV",
      "Um grupo de moradores organizou manifestação pacífica e sem armas em praça pública, sem bloquear vias essenciais. A Prefeitura exigiu autorização prévia por escrito para permitir o ato. Conforme a CF/88, a exigência é:",
      [["A", "Constitucional, pois o uso de praças públicas exige alvará prévio."],
       ["B", "Inconstitucional, pois basta aviso prévio à autoridade competente, sem necessidade de autorização."],
       ["C", "Constitucional apenas se o evento tiver mais de cem participantes."],
       ["D", "Inconstitucional apenas se houver presença da Defensoria Pública."]],
      "B", "Art. 5º, XVI, CF/88: todos podem reunir-se pacificamente, sem armas, em locais abertos ao público, INDEPENDENTEMENTE DE AUTORIZAÇÃO, exigindo-se apenas prévio aviso (que o STF dispensa até quando houver divulgação pública suficiente).", "Direito de reunião: exige AVISO prévio, jamais AUTORIZAÇÃO.", 2024, "TSE"),
    qME(D.const, T.fundamentais, "fgv", "Padrão FGV",
      "Segundo o Supremo Tribunal Federal, é ilícita a entrada forçada de policiais em domicílio, sem mandado judicial e à noite, quando amparada exclusivamente em:",
      [["A", "Flagrante delito confirmado por perícia posterior, mesmo sem fundadas razões prévias."],
       ["B", "Pedido de socorro vindo do interior da residência."],
       ["C", "Situação de desastre iminente no imóvel."],
       ["D", "Consentimento expresso, livre e documentado do morador."]],
      "A", "O STF exige FUNDADAS RAZÕES prévias (justa causa devidamente justificada) para ingresso forçado por flagrante sem mandado.\n\nNão vale justificar a entrada ilegal pelo que se encontrou só depois.", "Prova ilícita obtida só depois não convalida invasão de domicílio sem justa causa prévia."),
    car(D.const, T.fundamentais, "cebraspe", "@papiro.constitucional", "Crimes Inafiançáveis na CF/88 (RGA vs. 3TH)", [
      ["1. O mapa completo", "O art. 5º divide os crimes graves em dois blocos com regras bem diferentes de fiança, prescrição e graça/anistia.\n\n• Bloco 1 (RGA): Racismo e Grupos Armados.\n• Bloco 2 (3TH): Tortura, Tráfico, Terrorismo e Hediondos."],
      ["2. Bloco RGA (XLII e XLIV)", "• Racismo (inclusive injúria racial, conforme STF) e ação de grupos armados contra a ordem constitucional.\n• São INAFIANÇÁVEIS e IMPRESCRITÍVEIS.\n• A CF não fala expressamente em insuscetíveis de graça/anistia aqui."],
      ["3. Bloco 3TH (XLIII)", "• Tortura, Tráfico ilícito de drogas, Terrorismo e Crimes Hediondos.\n• São INAFIANÇÁVEIS e INSUSCETÍVEIS de graça ou anistia.\n• ATENÇÃO: eles PRESCREVEM normalmente!"],
      ["4. Pegadinha nº 1 das bancas", "• Cebraspe e FGV adoram dizer que tráfico de drogas ou crime hediondo é imprescritível.\n• ERRADO: apenas RGA (Racismo e Grupos Armados) não prescrevem."]
    ]),
    car(D.const, T.fundamentais, "letra_lei", "@papiro.constitucional", "Inviolabilidade de Domicílio e Provas (Art. 5º, XI)", [
      ["1. O que a CF entende por 'casa'", "Para o STF, o conceito é amplo e protege qualquer espaço privado não aberto ao público:\n• Residência habitual ou de veraneio.\n• Quarto de hotel ocupado e trailer.\n• Escritório profissional ou consultório (área restrita)."],
      ["2. Entrada COM mandado judicial", "• Só pode ocorrer DURANTE O DIA.\n• A Lei de Abuso de Autoridade define dia das 5h às 21h (e a doutrina clássica usa critérios físico-astronômicos).\n• Cumprir mandado à noite torna a prova ILÍCITA."],
      ["3. Entrada SEM mandado (Dia ou Noite)", "Permitida 24h apenas em:\n• Flagrante delito\n• Desastre\n• Para prestar socorro\n• Consentimento livre e comprovado do morador"],
      ["4. Exigência do STF no flagrante", "• Denúncia anônima isolada ou 'atitude suspeita' na rua NÃO autorizam invadir casa à noite.\n• A polícia precisa de FUNDADAS RAZÕES prévias registradas antes do ingresso (Tema 280 STF)."]
    ]),
    post(D.const, T.fundamentais, "cebraspe", "@papiro.constitucional", "CF na Veia",
      "Atenção ao art. 5º, XII:\n\n• Sigilo de DADOS telefônicos (extrato de ligações): CPI e juiz podem quebrar.\n• Sigilo das COMUNICAÇÕES telefônicas (grampo em tempo real): SÓ JUIZ pode autorizar!", "Sigilo · STF"),
    poll(D.const, T.fundamentais, "letra_lei", "@papiro.constitucional",
      "Qual crime é IMPRESCRITÍVEL segundo a CF/88?",
      [["A", "Tráfico de drogas"], ["B", "Racismo"]],
      "B", "Racismo e ação de grupos armados são imprescritíveis; tráfico, tortura, terrorismo e hediondos prescrevem normalmente."),

    // ================= CONSTITUCIONAL · REMÉDIOS CONSTITUCIONAIS (7) =================
    qCE(D.const, T.remedios, "letra_lei", "Padrão CEBRASPE",
      "O habeas corpus será concedido sempre que alguém sofrer ou se achar ameaçado de sofrer violência ou coação em sua liberdade de locomoção, por ilegalidade ou abuso de poder.",
      "C", "Redação fiel ao art. 5º, LXVIII, da Constituição Federal.", "Habeas Corpus protege exclusivamente a liberdade de locomoção (ir e vir)."),
    qCE(D.const, T.remedios, "cebraspe", "Cebraspe",
      "O habeas data é cabível para assegurar o acesso a informações de terceiro constantes de banco de dados público, ainda que o interessado não tenha buscado previamente a via administrativa.",
      "E", "Dois erros clássicos:\n• Caráter personalíssimo: protege apenas informações relativas à PRÓPRIA PESSOA do impetrante.\n• Súmula 2 do STJ: exige prova de recusa prévia administrativa.", "Habeas Data = dados PRÓPRIOS + recusa administrativa.", 2024, "MPU"),
    qCE(D.const, T.remedios, "cebraspe", "Padrão CEBRASPE",
      "Qualquer cidadão é parte legítima para propor ação popular que vise anular ato lesivo ao patrimônio público, ficando o autor, salvo comprovada má-fé, isento de custas judiciais e do ônus da sucumbência.",
      "C", "Literalidade do art. 5º, LXXIII, da CF/88.\n\nLembre que 'cidadão' significa pessoa física em pleno gozo dos direitos políticos (título de eleitor ativo).", "Ação Popular = só CIDADÃO (pessoa jurídica não pode propor, Súmula 365 STF)."),
    qME(D.const, T.remedios, "fgv", "Padrão FGV",
      "Maria teve seu direito líquido e certo de tomar posse em cargo público violado por ato ilegal de secretário estadual, comprovado por documentos. Não sendo caso de habeas corpus nem de habeas data, o remédio cabível é:",
      [["A", "Mandado de Injunção"], ["B", "Ação Popular"], ["C", "Mandado de Segurança"], ["D", "Reclamação Constitucional"]],
      "C", "Art. 5º, LXIX, CF/88: o Mandado de Segurança protege direito líquido e certo (comprovado de plano por documentos), não amparado por HC ou HD.", "Direito líquido e certo + prova documental pré-constituída = Mandado de Segurança (120 dias)."),
    qME(D.const, T.remedios, "fcc_outras", "FCC",
      "São ações constitucionais GRATUITAS segundo expressa previsão do art. 5º, LXXVII, da Constituição Federal:",
      [["A", "Mandado de Segurança e Ação Popular."],
       ["B", "Habeas Corpus e Habeas Data."],
       ["C", "Mandado de Injunção e Habeas Corpus."],
       ["D", "Ação Civil Pública e Habeas Data."]],
      "B", "São gratuitas para todos as ações de HABEAS CORPUS e HABEAS DATA (além dos atos necessários ao exercício da cidadania).", "Gratuitos por natureza (para todos): HC e HD. Ação Popular só isenta salvo má-fé.", 2024, "TRT"),
    car(D.const, T.remedios, "cebraspe", "@papiro.constitucional", "Mapa Completo dos 5 Remédios Constitucionais", [
      ["1. Habeas Corpus (LXVIII)", "• Protege: liberdade de locomoção (ir e vir).\n• Legitimidade: qualquer pessoa (inclusive sem advogado e até pessoa jurídica em favor de pessoa física).\n• Gratuito: sempre."],
      ["2. Habeas Data (LXXII)", "• Protege: acesso ou retificação de dados relativos à PRÓPRIA PESSOA em bancos públicos ou de caráter público.\n• Exige: recusa prévia na via administrativa (Súmula 2 STJ).\n• Gratuito: sempre."],
      ["3. Mandado de Segurança (LXIX)", "• Protege: direito líquido e certo (comprovado por documento, sem dilação probatória), residual (quando não cabe HC nem HD).\n• Prazo decadencial: 120 dias da ciência do ato.\n• Custa: paga custas (salvo gratuidade de justiça)."],
      ["4. Mandado de Injunção (LXXI)", "• Protege: exercício de direito constitucional inviabilizado por FALTA DE NORMA regulamentadora.\n• Atenção: não corrige ato ilegal concreto (isso é MS), corrige OMISSÃO legislativa."],
      ["5. Ação Popular (LXXIII)", "• Autor exclusivo: CIDADÃO (pessoa física com título de eleitor ativo). Pessoa jurídica NÃO pode (Súmula 365 STF).\n• Objeto: anular ato lesivo ao patrimônio público, moralidade, meio ambiente ou patrimônio histórico.\n• Custas: isento, SALVO comprovada má-fé."]
    ]),
    post(D.const, T.remedios, "fgv", "@papiro.constitucional", "CF na Veia",
      "Pegadinha clássica em Remédios:\n\n• Omissão de NORMA regulamentadora? Mandado de Injunção.\n• Omissão ou ato ILEGAL concreto com prova documental? Mandado de Segurança.", "MS vs. MI"),

    // ================= CONSTITUCIONAL · NACIONALIDADE E SOCIAIS (8) =================
    qCE(D.const, T.nacio, "letra_lei", "Padrão CEBRASPE",
      "São brasileiros natos os nascidos no estrangeiro de pai brasileiro ou de mãe brasileira, desde que qualquer deles esteja a serviço da República Federativa do Brasil.",
      "C", "Art. 12, I, 'b', da CF/88: critério sanguíneo + serviço do Brasil garante a nacionalidade originária (nato) imediatamente.", "A serviço do Brasil no exterior = brasileiro NATO direto."),
    qCE(D.const, T.nacio, "lei_seca_modificada", "Cebraspe",
      "O cargo de Ministro do Superior Tribunal de Justiça é privativo de brasileiro nato, assim como o de Ministro de Estado da Defesa.",
      "E", "Cuidado com o tribunal!\n\n• Privativo de brasileiro nato (MP3.COM): Ministro do STF.\n• Ministro do STJ pode ser brasileiro naturalizado!", "No MP3.COM só entra Ministro do STF (não STJ/TSE/TST).", 2024, "STJ"),
    qCE(D.const, T.nacio, "cebraspe", "Padrão CEBRASPE",
      "A lei não poderá estabelecer distinção entre brasileiros natos e naturalizados, salvo nos casos previstos na própria Constituição Federal.",
      "C", "Literalidade do art. 12, § 2º, da CF/88. Lei infraconstitucional não pode criar restrições extras contra naturalizados.", "Distinção nato vs. naturalizado = SOMENTE na Constituição."),
    qME(D.const, T.nacio, "fgv", "FGV",
      "Um brasileiro nato adquiriu voluntariamente outra nacionalidade em país estrangeiro por conveniência profissional em 2025. Conforme a redação vigente da CF/88 (EC 131/2023), ele:",
      [["A", "Perde automaticamente a nacionalidade brasileira."],
       ["B", "Não perde a nacionalidade brasileira, salvo se fizer pedido expresso de perda perante autoridade brasileira competente."],
       ["C", "Torna-se brasileiro naturalizado."],
       ["D", "Fica com os direitos políticos suspensos por cinco anos."]],
      "B", "A EC 131/2023 mudou a regra!\n\nHoje, a aquisição de outra nacionalidade NÃO gera mais perda automática da brasileira. Só perde quem pedir expressamente (desde que não fique apátrida).", "EC 131/2023: dupla nacionalidade não gera perda automática; só por pedido expresso.", 2024, "FGV"),
    qME(D.const, T.nacio, "fcc_outras", "Padrão FCC",
      "Conforme o art. 6º da CF/88, todos os direitos abaixo são expressamente listados como direitos sociais, EXCETO:",
      [["A", "Alimentação e moradia."],
       ["B", "Transporte e assistência aos desamparados."],
       ["C", "Propriedade privada e herança."],
       ["D", "Educação, saúde e segurança."]],
      "C", "Propriedade privada e herança estão no art. 5º (direitos individuais).\n\nArt. 6º (direitos sociais): educação, saúde, alimentação, trabalho, moradia, transporte, lazer, segurança, previdência social, proteção à maternidade/infância e assistência aos desamparados.", "Art. 6º = direitos sociais (inclui transporte e alimentação)."),
    car(D.const, T.nacio, "cebraspe", "@papiro.constitucional", "Nacionalidade na CF/88 (Cargos e EC 131/2023)", [
      ["1. Cargos do Nato: M · P · 3", "• M: Ministro do STF (Atenção: STJ, TST, TSE e STM aceitam naturalizado).\n• P3: Presidente e Vice da República, Presidente da Câmara dos Deputados e Presidente do Senado Federal."],
      ["2. Cargos do Nato: .C .O .M", "• C: Carreira diplomática.\n• O: Oficial das Forças Armadas.\n• M: Ministro de Estado da Defesa."],
      ["3. Bônus que derruba em prova", "Também são privativos de brasileiro nato os 6 cidadãos que integram o Conselho da República (art. 89, VII).\n• Lei ordinária NUNCA pode criar novo cargo exclusivo de nato."],
      ["4. Nova regra de perda (EC 131/2023)", "• Brasileiro que adquire outra nacionalidade NÃO perde mais a brasileira automaticamente.\n• Só perde por pedido expresso (se não gerar apatridia) ou cancelamento judicial da naturalização por fraude/atentado contra a ordem constitucional."]
    ]),
    post(D.const, T.nacio, "cebraspe", "@papiro.constitucional", "CF na Veia",
      "Atualização obrigatória (EC 131/2023):\n\nBrasileiro que adquire outra nacionalidade NÃO perde mais a nacionalidade brasileira!\nSó há perda por cancelamento judicial da naturalização ou por PEDIDO EXPRESSO do interessado.", "Nacionalidade · EC 131"),
    poll(D.const, T.nacio, "letra_lei", "@papiro.constitucional",
      "Qual cargo pode ser ocupado por brasileiro NATURALIZADO?",
      [["A", "Ministro da Defesa"], ["B", "Ministro do STJ"]],
      "B", "Apenas Ministro do STF está no rol privativo de brasileiro nato (MP3.COM). Ministro do STJ pode ser naturalizado."),

    // ================= ADMINISTRATIVO · ATOS ADMINISTRATIVOS (9) =================
    qCE(D.adm, T.atos, "letra_lei", "Padrão CEBRASPE",
      "Os atributos da presunção de legitimidade, imperatividade e autoexecutoriedade estão presentes em todos os atos administrativos sem exceção.",
      "E", "Apenas a PRESUNÇÃO DE LEGITIMIDADE (e tipicidade para parte da doutrina) está presente em todos os atos.\n\nImperatividade e autoexecutoriedade faltam, por exemplo, nos atos enunciativos (certidões) e na cobrança de multas.", "Presente em TODOS os atos = presunção de legitimidade/veracidade."),
    qCE(D.adm, T.atos, "cebraspe", "Cebraspe",
      "Pela teoria dos motivos determinantes, se o administrador motivar um ato administrativo discricionário, a validade do ato ficará vinculada à existência e veracidade dos motivos alegados.",
      "C", "Mesmo quando a lei não exigia motivação, se o agente público expôs o motivo, fica VINCULADO a ele.\n\nSe o motivo declarado for falso ou inexistente, o ato será nulo.", "Teoria dos motivos determinantes: motivou, vinculou.", 2024, "PF"),
    qCE(D.adm, T.atos, "cebraspe", "Padrão CEBRASPE",
      "A convalidação de ato administrativo com vício sanável de competência ou forma produz efeitos prospectivos (ex nunc), preservando apenas os atos futuros.",
      "E", "A convalidação (art. 55 da Lei 9.784/99) corrige defeitos sanáveis de FOrma e COmpetência não exclusiva, produzindo efeitos RETROATIVOS (ex tunc) à data em que o ato nasceu.", "Convalidação = FO-CO (forma e competência) + efeitos EX TUNC (retroativos)."),
    qME(D.adm, T.atos, "fgv", "FGV",
      "Determinado servidor recebeu autorização precária para usar espaço público em feira cultural. Meses depois, a Prefeitura concluiu que o local precisava ser transformado em ponto de ônibus e extinguiu o ato válido. Essa extinção denomina-se:",
      [["A", "Anulação, com efeitos ex tunc."],
       ["B", "Revogação, por conveniência e oportunidade."],
       ["C", "Cassação, por descumprimento pelo particular."],
       ["D", "Caducidade, por edição de lei posterior."]],
      "B", "O ato era válido/legal, mas tornou-se inconveniente ao interesse público. A extinção de ato válido por mérito administrativo é a REVOGAÇÃO (efeitos ex nunc).", "Anulação = ilegalidade. Revogação = mérito. Cassação = culpa do particular. Caducidade = lei nova.", 2024, "FGV"),
    qME(D.adm, T.atos, "fgv", "Padrão FGV",
      "Sobre os requisitos (elementos) do ato administrativo, assinale os dois que podem ser discricionários quando a lei concede margem de escolha ao administrador:",
      [["A", "Competência e finalidade."],
       ["B", "Forma e competência."],
       ["C", "Motivo e objeto."],
       ["D", "Finalidade e objeto."]],
      "C", "Dos 5 requisitos (CO-FI-FO-MO-OB):\n• Sempre vinculados: Competência, Finalidade e Forma (em regra).\n• Podem ser discricionários: MOTIVO e OBJETO (o chamado mérito administrativo).", "Mérito administrativo mora em MO-OB (Motivo e Objeto)."),
    qME(D.adm, T.atos, "fcc_outras", "Padrão FCC",
      "Quanto à extinção dos atos administrativos, ocorre a CASSAÇÃO quando:",
      [["A", "Sobrevém norma jurídica que torna inadmissível a situação antes permitida."],
       ["B", "O destinatário descumpre condições exigidas para a manutenção do ato."],
       ["C", "O ato nasce com vício insanável de finalidade."],
       ["D", "A Administração retira o ato por razões de oportunidade."]],
      "B", "Diferença clássica:\n• Cassação: beneficiário descumpriu condições (ex.: cassar licença de hotel que virou cassino).\n• Caducidade: lei nova incompatível.\n• Anulação: vício de origem.", "Cassação = culpa do particular. Caducidade = lei nova."),
    car(D.adm, T.atos, "cebraspe", "@papiro.administrativo", "Extinção dos Atos Administrativos (5 Hipóteses)", [
      ["1. Anulação (Ilegalidade)", "• Motivo: ato nasceu ILEGAL.\n• Quem faz: Administração (autotutela) ou Judiciário.\n• Efeitos: EX TUNC (retroagem à origem), ressalvados terceiros de boa-fé.\n• Prazo: 5 anos para atos favoráveis ao administrado de boa-fé."],
      ["2. Revogação (Mérito)", "• Motivo: ato era VÁLIDO, mas tornou-se inconveniente ou inoportuno.\n• Quem faz: SOMENTE a própria Administração (Judiciário nunca revoga ato administrativo do Executivo).\n• Efeitos: EX NUNC (daqui para frente)."],
      ["3. Cassação (Culpa do particular)", "• O ato era legal, mas o beneficiário DESCUMPRIU condições exigidas para mantê-lo.\n• Exemplo: hotel licenciado que passa a funcionar como casa de jogos ilegais tem o alvará cassado."],
      ["4. Caducidade (Lei nova)", "• O ato era válido, mas sobrevém LEI NOVA que torna aquela situação incompatível.\n• Exemplo: permissão para banca de jornal em calçada proibida por plano diretor posterior."],
      ["5. Contraposição (Derrubada)", "• Um novo ato, emitido com competência diversa, elimina os efeitos do ato anterior.\n• Exemplo clássico: a exoneração derruba automaticamente os efeitos da nomeação."]
    ]),
    post(D.adm, T.atos, "letra_lei", "@papiro.administrativo", "Direito Direto",
      "Convalidação cabe em quais elementos?\n\nGuarde o FO-CO:\n• FOrma (quando não essencial à validade)\n• COmpetência (quando não exclusiva)\n\nProibida quando gerar lesão ao interesse público ou prejuízo a terceiros!", "Atos · FO-CO"),
    poll(D.adm, T.atos, "cebraspe", "@papiro.administrativo",
      "Onde reside o mérito administrativo (discricionariedade)?",
      [["A", "Competência e Finalidade"], ["B", "Motivo e Objeto"]],
      "B", "Competência, Finalidade e Forma são vinculados; o mérito reside no Motivo e no Objeto."),

    // ================= ADMINISTRATIVO · PODERES (8) =================
    qCE(D.adm, T.poderes, "letra_lei", "Padrão CEBRASPE",
      "O poder disciplinar autoriza a Administração Pública a apurar infrações e aplicar penalidades tanto aos servidores públicos quanto aos particulares sujeitos a vínculo específico com o Estado.",
      "C", "O poder disciplinar alcança servidores E particulares com vínculo jurídico específico (como contratados, alunos de escola pública ou concessionários).", "Poder Disciplinar = vínculo interno/especial. Poder de Polícia = particular em geral."),
    qCE(D.adm, T.poderes, "cebraspe", "Padrão CEBRASPE",
      "O abuso de poder configura-se apenas na modalidade desvio de finalidade, quando o agente pratica ato visando fim diverso do previsto em lei.",
      "E", "O abuso de poder ocorre em DUAS modalidades:\n• Excesso de poder: vício de COMPETÊNCIA (agente vai além do limite).\n• Desvio de finalidade: vício de FINALIDADE (fim diverso do interesse público).", "Abuso de poder = Excesso de poder (competência) + Desvio de poder (finalidade)."),
    qCE(D.adm, T.poderes, "cebraspe", "Cebraspe",
      "Decorrem do poder hierárquico as prerrogativas de dar ordens, fiscalizar, rever atos, delegar e avocar atribuições entre órgãos e agentes de uma mesma pessoa jurídica.",
      "C", "Correto! E lembre: há relação hierárquica dentro da mesma pessoa jurídica (subordinação), mas NÃO existe hierarquia entre a Administração Direta e as autarquias/estatais (há apenas vinculação/tutela).", "Entre órgão e superior = hierarquia. Entre União e autarquia = vinculação (sem hierarquia).", 2024, "CGU"),
    qME(D.adm, T.poderes, "fgv", "Padrão FGV",
      "Em fiscalização de trânsito, um agente aplicou multa a motorista particular que estacionou em local proibido. A penalidade decorre diretamente do poder:",
      [["A", "Disciplinar, pela infração às normas de trânsito."],
       ["B", "Hierárquico, pela subordinação do motorista ao órgão."],
       ["C", "De polícia, por restringir interesse privado em favor da coletividade."],
       ["D", "Regulamentar, por editar norma de trânsito."]],
      "C", "Não há vínculo funcional nem contratual entre o motorista e o Estado: trata-se de restrição geral imposta pelo PODER DE POLÍCIA.", "Multa a particular comum = Poder de Polícia."),
    qME(D.adm, T.poderes, "fgv", "FGV",
      "De acordo com o art. 13 da Lei nº 9.784/99, NÃO podem ser objeto de delegação administrativa:",
      [["A", "A edição de atos de caráter normativo, a decisão de recursos administrativos e as matérias de competência exclusiva."],
       ["B", "Apenas os atos discricionários praticados por ministros de Estado."],
       ["C", "Os atos de mero expediente e a assinatura de certidões."],
       ["D", "Qualquer ato praticado por chefia imediata a subordinado direto."]],
      "A", "Memorize o mnemônico CENORA (art. 13, Lei 9.784/99):\n• CE: Competência Exclusiva\n• NO: atos NOrmativos\n• RA: Recursos Administrativos.", "Proibidos de delegar = CENORA (Exclusiva, Normativos, Recursos).", 2024, "TSE"),
    qME(D.adm, T.poderes, "fcc_outras", "Padrão FCC",
      "Sobre o ciclo de polícia e a jurisprudência do STF (RE 633.782), a delegação de atos do poder de polícia a pessoa jurídica de direito privado integrante da Administração Indireta:",
      [["A", "É vedada para qualquer fase do ciclo de polícia."],
       ["B", "É admitida nas fases de consentimento, fiscalização e sanção, desde que constituída por capital social majoritariamente público e em regime não concorrencial."],
       ["C", "É permitida inclusive para empresas privadas contratadas via licitação comum."],
       ["D", "Abrange a fase de legislação de infrações."]],
      "B", "Tese do STF: consentimento, fiscalização e sanção podem ser delegados a estatal de direito privado com capital majoritariamente público, prestação exclusiva de serviço público e atuação sem concorrência.\n\nA fase de LEGISLAÇÃO é indelegável.", "Ciclo de polícia (LCFS): Legislação nunca se delega."),
    car(D.adm, T.poderes, "cebraspe", "@papiro.administrativo", "Poder Hierárquico: Delegação, Avocação e CENORA", [
      ["1. Regra da Delegação", "• Pode delegar a subordinado OU a órgão de mesma hierarquia (não exige subordinação).\n• Sempre temporária e revogável a qualquer tempo.\n• Quem responde por eventual ilegalidade é o DELEGADO (Súmula 510 STF)."],
      ["2. Proibidos de delegar (CENORA)", "Art. 13 da Lei 9.784/99 proíbe delegar:\n• CE: Competência Exclusiva de órgão ou autoridade.\n• NO: edição de atos NOrmativos.\n• RA: decisão de Recursos Administrativos."],
      ["3. Regra da Avocação", "• É chamar de volta atribuição de órgão INFERIOR (exige subordinação).\n• Só cabe em caráter EXCEPCIONAL e por motivos relevantes devidamente justificados."],
      ["4. Pegadinha: Direta vs. Indireta", "• Dentro do mesmo ente (Ministro -> Diretor): há HIERARQUIA.\n• Entre União e Autarquia/Estatal: NÃO há hierarquia, apenas VINCULAÇÃO (controle finalístico / tutela)."]
    ]),
    post(D.adm, T.poderes, "letra_lei", "@papiro.administrativo", "Direito Direto",
      "Avocação x Delegação (Lei 9.784/99):\n\n• DELEGAÇÃO: para subordinado ou órgão de MESMA hierarquia.\n• AVOCAÇÃO: só de órgão inferior, em caráter EXCEPCIONAL e por motivos relevantes justificados!", "Poder Hierárquico"),

    // ================= ADMINISTRATIVO · PRINCÍPIOS (8) =================
    qCE(D.adm, T.principios, "letra_lei", "Padrão CEBRASPE",
      "Pelo princípio da legalidade administrativa, ao agente público só é lícito fazer o que a lei expressamente autoriza ou determina.",
      "C", "Diferença entre os dois lados da legalidade:\n• Particular: pode tudo que a lei não proíbe.\n• Administrador Público: só pode o que a lei autoriza.", "Legalidade pública = só faz o que a lei permite."),
    qCE(D.adm, T.principios, "cebraspe", "Padrão CEBRASPE",
      "A divulgação de obras públicas com o nome, símbolo ou slogan pessoal do prefeito viola diretamente o princípio constitucional da impessoalidade.",
      "C", "Art. 37, § 1º, CF/88: a publicidade oficial deve ter caráter educativo, informativo ou de orientação social, proibida promoção pessoal.", "Promoção pessoal com dinheiro público = viola impessoalidade."),
    qCE(D.adm, T.principios, "cebraspe", "Cebraspe",
      "A vedação de aplicação retroativa de nova interpretação administrativa (art. 2º, XIII, Lei 9.784/99) decorre do princípio da segurança jurídica.",
      "C", "A segurança jurídica protege o cidadão de boa-fé contra mudanças bruscas de entendimento administrativo sobre situações já consolidadas.", "Nova interpretação não retroage para prejudicar = Segurança Jurídica.", 2024, "MPU"),
    qME(D.adm, T.principios, "fgv", "Padrão FGV",
      "Conforme a Súmula Vinculante 13 do STF, a nomeação de cônjuge ou parente até o 3º grau da autoridade nomeante para cargo em comissão viola a Constituição. Segundo o próprio STF, essa proibição em regra NÃO se aplica automaticamente a:",
      [["A", "Cargos de chefia em autarquias federais."],
       ["B", "Cargos políticos (como Secretário Estadual ou Ministro de Estado), salvo fraude ou inaptidão técnica."],
       ["C", "Cargos de assessoramento no Poder Legislativo."],
       ["D", "Cargos comissionados no Poder Judiciário."]],
      "B", "O STF entende que a SV 13 (nepotismo) não atinge automaticamente cargos de natureza POLÍTICA (Ministros, Secretários), exceto se houver fraude à lei, nepotismo cruzado ou manifesta ausência de qualificação.", "SV 13: veda nepotismo em cargos em comissão até 3º grau; exceção = cargos políticos (salvo fraude)."),
    qME(D.adm, T.principios, "fcc_outras", "FCC",
      "Qual princípio implícito impede que o Poder Judiciário declare nulas soluções administrativas apenas por discordar da conveniência técnica, exigindo análise de adequação e necessidade?",
      [["A", "Indisponibilidade do interesse público."],
       ["B", "Razoabilidade e proporcionalidade."],
       ["C", "Continuidade dos serviços públicos."],
       ["D", "Autotutela administrativa."]],
      "B", "A proporcionalidade (adequação, necessidade e proporcionalidade em sentido estrito) e a razoabilidade limitam excessos sem invadir o mérito legítimo.", "Proporcionalidade: adequação + necessidade + equilíbrio custo/benefício.", 2024, "TRT"),
    car(D.adm, T.principios, "letra_lei", "@papiro.administrativo", "LIMPE + Princípios Implícitos que Mais Caem", [
      ["1. Legalidade e Impessoalidade", "• Legalidade: particular pode tudo que a lei não proíbe; agente público só faz o que a lei autoriza.\n• Impessoalidade: veda promoção pessoal (art. 37, § 1º) e fundamenta a SV 13 (nepotismo)."],
      ["2. Moralidade, Publicidade e Eficiência", "• Moralidade: exige ética e boa-fé objetiva (ato legal pode ser imoral).\n• Publicidade: regra é transparência (sigilo só para segurança/intimidade).\n• Eficiência: entrou com a EC 19/98 (foco em resultados e avaliação de desempenho)."],
      ["3. Autotutela e Segurança Jurídica", "• Autotutela (Súmula 473 STF): Administração anula atos ilegais e revoga inconvenientes.\n• Segurança Jurídica: proíbe aplicar nova interpretação retroativamente (art. 2º, XIII, Lei 9.784/99)."],
      ["4. Nepotismo (SV 13 STF)", "• Proíbe cônjuge, companheiro ou parente até 3º grau em cargo em comissão ou função de confiança.\n• Exceção: cargos POLÍTICOS (Ministro/Secretário), salvo fraude, nepotismo cruzado ou falta de qualificação."]
    ]),
    post(D.adm, T.principios, "cebraspe", "@papiro.administrativo", "Direito Direto",
      "Atenção ao prazo da Autotutela (art. 54, Lei 9.784/99):\n\nA Administração tem 5 ANOS para anular atos favoráveis ao administrado de boa-fé.\nSe houver MÁ-FÉ comprovada, não corre o prazo decadencial!", "Autotutela · 5 anos"),
    poll(D.adm, T.principios, "letra_lei", "@papiro.administrativo",
      "Qual princípio foi inserido no art. 37 pela EC 19/1998?",
      [["A", "Publicidade"], ["B", "Eficiência"]],
      "B", "Legalidade, Impessoalidade, Moralidade e Publicidade vêm desde 1988; Eficiência entrou em 1998."),

    // ================= PROCESSUAL PENAL · INQUÉRITO (6) =================
    qCE(D.procpenal, T.inquerito, "letra_lei", "Padrão CEBRASPE",
      "O inquérito policial é procedimento administrativo inquisitório e dispensável ao oferecimento da denúncia quando o Ministério Público já dispõe de elementos mínimos de autoria e materialidade.",
      "C", "Se houver justa causa por outras peças de informação (como CPI ou documentos), o MP pode denunciar sem prévio inquérito policial.", "Inquérito Policial = escrito, sigiloso, oficial, oficioso, indisponível e DISPENSÁVEL."),
    qCE(D.procpenal, T.inquerito, "cebraspe", "Cebraspe",
      "Caso a autoridade policial conclua, ao final das investigações, que o fato apurado é manifestamente atípico, poderá determinar diretamente o arquivamento dos autos do inquérito.",
      "E", "Art. 17 do CPP: a autoridade policial NÃO poderá mandar arquivar autos de inquérito (princípio da indisponibilidade).", "Delegado instaura e relata; NUNCA arquiva inquérito.", 2024, "PF"),
    qCE(D.procpenal, T.inquerito, "cebraspe", "Padrão CEBRASPE",
      "Nos crimes de ação penal pública condicionada à representação, a retratação da vítima é cabível apenas até o recebimento da denúncia pelo juiz.",
      "E", "Art. 25 do CPP: a representação será irretratável DEPOIS DE OFERECIDA a denúncia.\n\nA banca trocou 'oferecimento' por 'recebimento'.", "Retratação da representação = até o OFERECIMENTO da denúncia (salvo Lei Maria da Penha)."),
    qME(D.procpenal, T.inquerito, "fgv", "FGV",
      "De acordo com o art. 155 do Código de Processo Penal, o juiz NÃO poderá fundamentar sentença condenatória exclusivamente nos elementos informativos colhidos no inquérito policial, RESSALVADAS:",
      [["A", "As confissões informais colhidas sem advogado."],
       ["B", "As provas cautelares, não repetíveis e antecipadas."],
       ["C", "As declarações de testemunhas ouvidas apenas na delegacia."],
       ["D", "As interceptações telefônicas não homologadas."]],
      "B", "Literalidade do art. 155, caput, do CPP.\n\nProvas cautelares, não repetíveis e antecipadas submetem-se ao contraditório diferido e podem embasar condenação.", "Art. 155 CPP: exceção à regra = provas cautelares, não repetíveis e antecipadas.", 2024, "PC"),
    car(D.procpenal, T.inquerito, "cebraspe", "@papiro.processopenal", "Inquérito Policial: Características e Provas", [
      ["1. Dispensável e Inquisitório", "• Dispensável: se o MP já tiver justa causa (CPI, auditoria, documentos), denuncia direto sem IP.\n• Inquisitório: não há contraditório pleno nem ampla defesa na fase policial."],
      ["2. Sigilo e Súmula Vinculante 14", "• O sigilo vale para terceiros e imprensa, mas o ADVOGADO tem acesso amplo aos elementos JÁ DOCUMENTADOS.\n• Diligências em andamento (ex.: escuta telefônica ativa) ficam fora até conclusão."],
      ["3. Indisponível (Art. 17 CPP)", "• Delegado NUNCA arquiva inquérito, mesmo convicto de atipicidade ou prescrição.\n• Arquivamento só cabe ao Ministério Público (art. 28 CPP)."],
      ["4. Valor Probatório (Art. 155 CPP)", "• O juiz NÃO pode condenar com base EXCLUSIVA nos elementos do inquérito.\n• Exceções da lei: provas CAUTELARES, NÃO REPETÍVEIS e ANTECIPADAS."]
    ]),
    post(D.procpenal, T.inquerito, "cebraspe", "@papiro.processopenal", "Processo Penal Raiz",
      "Súmula Vinculante 14:\n\nO advogado do investigado tem direito amplo ao que JÁ ESTÁ documentado no inquérito.\nDiligências EM ANDAMENTO (como escuta ativa) permanecem sigilosas para não frustrar a investigação!", "Inquérito · SV 14"),

    // ================= PROCESSUAL PENAL · PRISÕES & PENAL · EXCLUDENTES (7) =================
    qCE(D.penal, T.excludentes, "letra_lei", "Padrão CEBRASPE",
      "De acordo com o Código Penal, não há crime quando o agente pratica o fato em estado de necessidade, em legítima defesa, em estrito cumprimento de dever legal ou no exercício regular de direito.",
      "C", "Literalidade do art. 23 do Código Penal (as 4 excludentes de ilicitude).", "Excludentes de ilicitude (ELÉ): Estado de necessidade, Legítima defesa, Estrito cumprimento e Exercício regular."),
    qCE(D.procpenal, T.prisoes, "lei_seca_modificada", "Padrão CEBRASPE",
      "Considera-se em flagrante presumido o agente que é perseguido, logo após o crime, pela autoridade ou pelo ofendido em situação que faça presumir ser autor da infração.",
      "E", "Troca clássica de bancas policiais (art. 302 do CPP):\n• Perseguido LOGO APÓS = Flagrante IMPRÓPRIO (quase-flagrante).\n• Encontrado LOGO DEPOIS com armas/objetos = Flagrante PRESUMIDO (ficto).", "Perseguido logo após = IMPRÓPRIO. Encontrado logo depois = PRESUMIDO."),
    qCE(D.procpenal, T.prisoes, "cebraspe", "Cebraspe",
      "Qualquer do povo poderá prender quem quer que seja encontrado em flagrante delito, enquanto as autoridades policiais e seus agentes deverão fazê-lo.",
      "C", "Art. 301 do CPP:\n• Qualquer do povo: flagrante FACULTATIVO ('poderá').\n• Autoridades e agentes: flagrante OBRIGATÓRIO ('deverão').", "Cidadão = faculdade. Policial = dever legal.", 2024, "PRF"),
    qME(D.penal, T.excludentes, "fgv", "Padrão FGV",
      "Durante assalto a uma farmácia, João reagiu usando moderadamente uma barra de ferro disponível no balcão, repelindo agressão injusta e atual contra sua vida e ferindo o assaltante. João agiu sob:",
      [["A", "Estado de necessidade, por existir perigo atual sem agressor humano."],
       ["B", "Legítima defesa, excluindo a ilicitude da conduta."],
       ["C", "Estrito cumprimento de dever legal."],
       ["D", "Inexigibilidade de conduta diversa, excluindo apenas a culpabilidade."]],
      "B", "Repelir agressão injusta, atual ou iminente, a direito próprio ou alheio, usando moderadamente os meios necessários, configura LEGÍTIMA DEFESA (art. 25 do CP).", "Agressão humana injusta = Legítima defesa. Perigo sem agressor = Estado de necessidade."),
    qME(D.procpenal, T.prisoes, "fcc_outras", "Padrão FCC",
      "Nos termos do art. 310 do CPP, após receber o auto de prisão em flagrante, o juiz deverá promover audiência de custódia no prazo máximo de:",
      [["A", "24 horas."], ["B", "48 horas."], ["C", "72 horas."], ["D", "5 dias úteis."]],
      "A", "Art. 310 do CPP: após receber o auto de prisão em flagrante, no prazo máximo de até 24 HORAS após a realização da prisão, o juiz promoverá audiência de custódia.", "Audiência de custódia = prazo máximo de 24 horas."),
    car(D.procpenal, T.prisoes, "cebraspe", "@papiro.processopenal", "Modalidades de Flagrante e Audiência de Custódia", [
      ["1. Flagrante Próprio (Real)", "• Art. 302, I e II, CPP: o agente está cometendo a infração ou acaba de cometê-la no local, sem fuga ou perseguição."],
      ["2. Flagrante Impróprio (Quase-flagrante)", "• Art. 302, III, CPP: é PERSEGUIDO, logo após, pela autoridade, pelo ofendido ou por qualquer pessoa, em situação que faça presumir ser autor."],
      ["3. Flagrante Presumido (Ficto)", "• Art. 302, IV, CPP: é ENCONTRADO, logo depois, com instrumentos, armas, objetos ou papéis que façam presumir ser ele autor (sem perseguição contínua)."],
      ["4. Preparado vs. Esperado", "• Preparado (agente provocador cria o crime): CRIME IMPOSSÍVEL, prisão ilegal (Súmula 145 STF).\n• Esperado (polícia só monitora delito espontâneo): PRISÃO VÁLIDA."],
      ["5. Prazos pós-prisão", "• Nota de culpa ao preso: até 24h.\n• Envio do auto ao juiz e MP: até 24h.\n• Audiência de custódia: prazo máximo de 24h (art. 310 CPP)."]
    ]),
    post(D.penal, T.excludentes, "cebraspe", "@papiro.penal", "Penal Direto",
      "Legítima Defesa vs. Estado de Necessidade:\n\n• LEGÍTIMA DEFESA: reação a AGRESSÃO HUMANA INJUSTA (atual ou iminente).\n• ESTADO DE NECESSIDADE: sacrifício de bem jurídico diante de PERIGO ATUAL (não exige agressor humano e não cabe a quem tem dever legal de enfrentar o perigo).", "Excludentes · Art. 23 CP"),

    // ================= RACIOCÍNIO LÓGICO · PROPOSIÇÕES (8) =================
    qCE(D.rlm, T.logica, "letra_lei", "Padrão CEBRASPE",
      "A negação lógica da proposição 'Pedro é agente federal e Ana é escrivã' é 'Pedro não é agente federal ou Ana não é escrivã'.",
      "C", "Lei de De Morgan para o 'E' (conjunção): nega as duas partes e troca o 'E' pelo 'OU'.", "Negar 'P e Q' = '~P ou ~Q'."),
    qCE(D.rlm, T.logica, "cebraspe", "Padrão CEBRASPE",
      "A negação de 'Se o edital sair hoje, então farei revisão' é 'Se o edital não sair hoje, então não farei revisão'.",
      "E", "Erro clássico! Para negar o 'Se P, então Q', você NUNCA usa outro 'Se... então'.\n\nRegra do MANÉ: MAntém a primeira E NEga a segunda ('O edital saiu hoje E não fiz revisão').", "Negação de 'Se P, então Q' = P e ~Q (Regra do MANÉ)."),
    qCE(D.rlm, T.logica, "cebraspe", "Cebraspe",
      "A proposição 'Se estudo todos os dias, então evoluo na matéria' é logicamente equivalente a 'Se não evoluo na matéria, então não estudo todos os dias'.",
      "C", "Contrapositiva do condicional! 'Se P, então Q' equivale a 'Se ~Q, então ~P' (inverte e nega as duas partes).", "Equivalência 1 do 'Se P, então Q': inverte e nega tudo ('Se ~Q, então ~P').", 2024, "TSE"),
    qME(D.rlm, T.logica, "fgv", "FGV",
      "Assinale a alternativa que apresenta uma proposição logicamente EQUIVALENTE a 'Se chove, então levo guarda-chuva'.",
      [["A", "Se levo guarda-chuva, então chove."],
       ["B", "Não chove ou levo guarda-chuva."],
       ["C", "Chove e não levo guarda-chuva."],
       ["D", "Se não chove, então não levo guarda-chuva."]],
      "B", "Segunda equivalência do 'Se P, então Q' (Regra do NEYMAR):\nNEga a primeira, troca por OU e MAntém a segunda = 'Não chove ou levo guarda-chuva'.", "Equivalência 2 do 'Se P, então Q' = '~P ou Q' (Nega a 1ª ou mantém a 2ª).", 2024, "SEFAZ"),
    qME(D.rlm, T.logica, "fgv", "Padrão FGV",
      "A negação lógica da afirmação 'Todos os fiscais chegaram no horário' é:",
      [["A", "Nenhum fiscal chegou no horário."],
       ["B", "Todos os fiscais chegaram atrasados."],
       ["C", "Pelo menos um fiscal não chegou no horário."],
       ["D", "Se é fiscal, então não chegou no horário."]],
      "C", "Nunca negue 'TODO' usando 'NENHUM'!\n\nA negação de 'Todo A é B' é 'Algum A não é B' (ou 'Pelo menos um / Existe um A que não é B').", "Negar TODO = PEA + NÃO (Pelo menos um / Existe / Algum ... não)."),
    qME(D.rlm, T.logica, "fcc_outras", "Padrão FCC",
      "Considerando P verdadeiro e Q falso, qual proposição composta tem valor lógico VERDADEIRO?",
      [["A", "P e Q"], ["B", "Se P, então Q"], ["C", "P se e somente se Q"], ["D", "P ou Q"]],
      "D", "Confira a tabela-verdade para P=V e Q=F:\n• P e Q: Falso\n• Se P então Q (Vera Fischer): Falso\n• Bicondicional (valores diferentes): Falso\n• P ou Q (basta um V): VERDADEIRO.", "No 'OU', basta uma parte verdadeira para tudo ser verdadeiro."),
    qCE(D.rlm, T.logica, "cebraspe", "Padrão CEBRASPE",
      "A proposição condicional 'Se 2 + 2 = 5, então Brasília é a capital do Brasil' possui valor lógico verdadeiro.",
      "C", "Na condicional (Se P, então Q), quando o antecedente (P) é FALSO e o consequente (Q) é VERDADEIRO, o resultado é VERDADEIRO.\n\nA condicional só fica falsa no caso V -> F (Vera Fischer).", "No 'Se P, então Q', F -> V e F -> F dão VERDADEIRO."),
    car(D.rlm, T.logica, "cebraspe", "@papiro.logica", "Condicional (Se P, então Q): Guia Definitivo", [
      ["1. Tabela-Verdade (Vera Fischer)", "• 'Se P, então Q' só é FALSO em 1 caso: 1ª Verdadeira e 2ª Falsa (V -> F).\n• Se a 1ª for FALSA, toda a condicional já é VERDADEIRA (F -> V = V e F -> F = V)."],
      ["2. Negação (Regra do MANÉ)", "• NUNCA negue 'Se... então' usando outro 'Se... então'.\n• MAntém a 1ª E NEga a 2ª: 'P e ~Q'.\n• Exemplo: Negar 'Se estudo, passo' = 'Estudei E não passei'."],
      ["3. Equivalência 1: Contrapositiva", "• Inverte a ordem e nega as duas partes: '~Q -> ~P'.\n• Exemplo: 'Se estudo, passo' equivale a 'Se não passei, não estudei'."],
      ["4. Equivalência 2: Disjunção (NEYMAR)", "• NEga a 1ª, troca por OU e MAntém a 2ª: '~P ou Q'.\n• Exemplo: 'Se estudo, passo' equivale a 'Não estudo OU passo'."],
      ["5. Bônus: Negação de Quantificadores", "• Negar TODO A é B: 'Pelo menos um / Existe / Algum A NÃO é B' (nunca use 'Nenhum').\n• Negar NENHUM A é B: 'Algum A é B'."]
    ]),

    // ================= MOTIVAÇÃO · PHOTO POSTS (4) =================
    photo(D.procpenal, T.inquerito, "@papiro.pf", "Formatura ANP · Polícia Federal", "assets/reels/pf-formatura.jpg",
      "Um dia vai ser o seu nome no Diário Oficial. Cada 5 minutos na fila bem aproveitados encurtam a distância até a Academia Nacional de Polícia.", "Motivação · PF"),
    photo(D.procpenal, T.prisoes, "@papiro.prf", "Formatura UNIPRF · PRF", "assets/reels/prf-formatura.jpg",
      "Disciplina silenciosa hoje, distintivo no peito amanhã. Enquanto o algoritmo comum rouba seu foco, aqui cada deslize fixa uma regra nova.", "Motivação · PRF"),
    photo(D.adm, T.poderes, "@papiro.academia", "Alvorada · Academia", "assets/reels/academia-treino.jpg",
      "Ninguém vê o treino das 6h, só veem a posse depois. Constância diária constrói o resultado que parece sorte para quem olha de fora.", "Disciplina"),
    photo(D.port, T.crase, "@papiro.foco", "Papiro · Madrugada", "assets/reels/mesa-papiro.jpg",
      "Café quente, edital aberto e 10 questões antes de sair. O concurso é vencido nos dias normais em que você escolheu revisar.", "Rotina")
  ];

  // Conferência em tempo de carga: 100 itens exatos
  const cards = entries.map(item => item.raw);

  window.mhPapiragramTestBank = Object.freeze({
    disciplines: D,
    topics: T,
    taxonomyNodes,
    cards
  });
})();
