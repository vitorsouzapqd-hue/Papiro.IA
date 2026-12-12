(function (root) {
  "use strict";

  const levelXp = [15, 25, 40, 70, 110, 175, 300];
  const trailData = [
    ["cards", "answer", "zap", "Detox de algoritmo", "Total de cards respondidos", "t01-detox-de-algoritmo", [
      [1, "Primeiro sinal de vida", "1 card feito. Já rendeu mais que suas últimas 3 horas vendo gente lavando tapete encardido no Reels."],
      [10, "Cura do brainrot", "10 cards sem precisar de um vídeo de Subway Surfers rodando embaixo pra segurar a atenção."],
      [25, "A Meta tá carente", "25 cards. O Instagram já subiu notificação de \"Fulano postou pela primeira vez em 2 anos\" no desespero."],
      [60, "Calote no algoritmo", "60 cards. O Zuckerberg olhou sua queda de tempo de tela e pediu um Rivotril."],
      [150, "Desempregou o TikTok", "150 cards enquanto a internet debate o término de um casal de subcelebridades que ninguém sabe o que faz."],
      [350, "Fuga da escala 6x1", "350 cards. Trocar dancinha por questão é o jeito mais digno de fugir de chefe mandando áudio no domingo."],
      [750, "Pesadelo do Zuckerberg", "750 cards. A Meta já colocou seu CPF no Serasa por derrubar a retenção do trimestre."]
    ]],
    ["goal_streak", "answer", "flame", "Ofensiva sem desculpa", "Dias seguidos batendo a meta", "t02-ofensiva-sem-desculpa", [
      [2, "Sobreviveu ao dia 2", "2 dias seguidos. Já durou mais que aquele cronograma perfeito no Notion que você montou no domingo."],
      [3, "Quebrou a maldição", "3 dias na sequência. A clássica promessa do \"segunda eu volto com tudo\" foi de arrasta."],
      [5, "Semana paga sem drama", "5 dias seguidos sem depender de vídeo motivacional com música do Interstellar no fundo."],
      [7, "Terror do studygram", "7 dias seguidos. A galera do estudo fofo ainda tá fazendo lettering no título do caderno."],
      [14, "Vício que presta", "14 dias. Seu dedo já abre o Papiragram antes do zap no reflexo. Terapia? Não, vontade de ganhar bem."],
      [30, "Um mês sem migué", "30 dias seguidos. Tá liberado julgar em silêncio quem diz \"não tenho tempo\" com 6h diárias de TikTok."],
      [60, "Skin de nomeado", "60 dias sem falhar. Farmando aura de quem vai pedir demissão sorrindo e sem olhar pra trás."]
    ]],
    ["goal_days", "answer", "calendar", "Cartão de ponto", "Dias totais com meta batida, não precisa ser seguido", "t03-cartao-de-ponto", [
      [1, "Hoje a culpa folgou", "Primeira meta paga. Tá liberado deitar no sofá sem aquela voz na cabeça te chamando de vagabundo."],
      [4, "Mais que na academia", "4 dias pagos. Já rendeu muito mais que o plano anual da academia que você só pisou em janeiro."],
      [10, "Dez dias na conta", "10 metas batidas. Enquanto isso, seu concorrente tá vendo o décimo review de caneta Stabilo pastel."],
      [20, "Não nasci herdeiro", "20 dias pagos. Como ninguém deixou uma fazenda no seu nome, o jeito é macetar o edital mesmo."],
      [35, "Inimigo do coach", "35 dias na conta. Fez mais de graça do que quem parcelou 3 mil reais em mentoria de \"mindset aprovado\"."],
      [60, "Sessenta sem caô", "60 dias pagos. Esse tipo de preparo não tem como fingir tomando 4 latas de energético na véspera."],
      [100, "Almoço de família em paz", "100 metas batidas. Quando a tia perguntar \"e o concurso?\", você já responde olhando no olho."]
    ]],
    ["correct", "answer", "award", "Mão calibrada", "Total de questões acertadas", "t04-mao-calibrada", [
      [3, "Eu sabo", "3 acertos. Já bateu aquele surto de 10 segundos achando que a posse sai mês que vem."],
      [10, "Chute com diploma", "10 acertos. Pelo menos metade já não foi no famoso \"vou na C que é de Cristo\"."],
      [25, "Pegou a maldade", "25 acertos. Já tá olhando pra alternativa absurda e rindo da cara de pau da banca."],
      [60, "Deu green no gabarito", "60 acertos. Dá muito mais retorno que o Tigrinho e ainda não destrói seu nome no Serasa."],
      [120, "Amassando o edital", "120 acertos. Enquanto uns compram iPad pra fazer resumo bonito e ver Netflix, você faz ponto."],
      [250, "Taxa que dá retorno", "250 acertos. Sua inscrição finalmente parou de ser doação pro churrasco de fim de ano da banca."],
      [500, "Quinhentos na lata", "500 acertos. Não sobrou absolutamente nada pro concorrente que assiste aula deitado em 2x."]
    ]],
    ["combo", "answer", "zap", "Sequência quente", "Recorde de acertos seguidos sem errar", "t05-sequencia-quente", [
      [3, "Trinca respeitável", "3 seguidas. Calma, calabreso, não vai financiar o Honda Civic ainda não."],
      [5, "Mão pegando fogo", "5 em fila. Agora dá até um frio na espinha de clicar na próxima e estragar o clima."],
      [8, "Bugou o sistema", "8 seguidas. Nesse ponto você já começou a desconfiar que o app travou no modo fácil."],
      [12, "Absoluto cinema", "12 acertos seguidos. Até o chute hoje tá saindo com fundamentação de ministro do STF."],
      [16, "Tá de hack?", "16 em fila. Se a banca descobrir que você tá nesse ritmo, ela cancela o edital por medo."],
      [22, "Alguém chama o VAR", "22 seguidas sem errar. O examinador já tá cavucando um decreto de 1941 pra tentar te derrubar."],
      [30, "Trinta sem piscar", "30 acertos seguidos. Ou você virou o Vade Mecum ambulante ou vazou o gabarito no seu zap."]
    ]],
    ["n3", "answer", "shield", "Sem medo de enunciado feio", "Acertos em questões Difíceis - N3", "t06-sem-medo-de-enunciado-feio", [
      [1, "Encarou o textão", "1 difícil acertada. Metade dos candidatos ainda tá tentando achar o verbo da primeira frase."],
      [3, "Leu sem pedir resumo", "3 N3 no bolso. Leu 12 linhas inteiras sem jogar no ChatGPT pedindo \"resume pra mim\"."],
      [8, "Filtro de turista", "8 difíceis acertadas. É aqui que a galera do \"vou fazer só por experiência\" vai de arrasta."],
      [15, "Casca-grossa demais", "15 N3 resolvidas. Questão dada todo mundo acerta; o holerite gordo mora nessas feias aqui."],
      [30, "Causador de choro", "30 difíceis na lata. São essas que geram 500 comentários xingando a banca no Instagram domingo à noite."],
      [60, "Imune a trauma", "60 N3 acertadas. A sala saindo dizendo \"tava fora do edital\" e você já calculando sua posição."],
      [120, "Boss final da banca", "120 difíceis resolvidas. Pode mandar textão de meia página que você já mastiga no café da manhã."]
    ]],
    ["cebraspe", "answer", "book", "Domador do CEBRASPE", "Acertos em questões Padrão CEBRASPE", "t07-domador-do-cebraspe", [
      [3, "Fui tapeado? Hoje não", "3 do CEBRASPE sem tropeçar num \"salvo\" escondido depois da quarta vírgula."],
      [10, "Alérgico a \"sempre\"", "10 do CEBRASPE. Viu \"exclusivamente\" na frase e sua sobrancelha subiu no automático."],
      [20, "Sem doar ponto", "20 acertos. O CEBRASPE tentou levar seu ponto igual mão leve no ônibus lotado e ficou sem nada."],
      [40, "Psicológico em dia", "40 do CEBRASPE. Já marca \"Errado\" sem entrar em parafuso achando que é pegadinha dupla."],
      [80, "Saldo gordo de verdade", "80 acertos. Nesse ritmo você não vai precisar deixar 40 itens em branco rezando um Pai-Nosso."],
      [150, "Quebrou a banca", "150 do CEBRASPE. A banca inverteu o conceito achando que era gênio e você só deu risada."],
      [300, "Dono do Certo e Errado", "300 no CEBRASPE. Uma errada anula uma certa? Problema de quem erra, meu chapa."]
    ]],
    ["fgv", "answer", "book", "Psicólogo da FGV", "Acertos em questões Padrão FGV", "t08-psicologo-da-fgv", [
      [3, "Entendeu o caso do Alfa", "3 da FGV acertadas sem coringar com o drama de João, Maria e o Município Alfa."],
      [10, "Fluente em FGVês", "10 da FGV. Você já aceitou que entre duas certas ganha a que o examinador escolheu depois do almoço."],
      [20, "Nem Freud explica", "20 da FGV. Passou pelo português freestyle da banca sem precisar marcar terapia de emergência."],
      [40, "Leitor de fanfic", "40 da FGV. A banca escreveu 15 linhas de novela mexicana só pra cobrar um parágrafo único."],
      [80, "Zero recurso no domingo", "80 da FGV. Passou por cima sem precisar escrever textão pedindo anulação no fórum."],
      [150, "Coringou a FGV", "150 da FGV. Pela primeira vez foi o examinador que ficou confuso olhando o seu resultado."],
      [300, "Pós-doutor em FGV", "300 na FGV. Já adivinha o que o autor quis dizer mesmo quando nem o autor sabia."]
    ]],
    ["fcc", "answer", "book", "Decifrador da FCC", "Acertos em questões Padrão FCC", "t09-decifrador-da-fcc", [
      [3, "Ctrl+C não te engana", "3 da FCC. A banca copiou e colou a lei seca achando que ia passar batido, mas não passou."],
      [10, "\"Pode\" virou \"deve\"", "10 da FCC. A banca trocou uma palavra achando que era o Coringa e levou um não na cara."],
      [20, "Lei seca pura sem gelo", "20 da FCC. Cinco alternativas gigantes de texto legal e você não deu um único bocejo."],
      [40, "Caçador de rodapé", "40 da FCC. A banca desenterrou o inciso que ninguém lê e deu de cara com você sentado lá."],
      [80, "Adeus \"fiquei entre duas\"", "80 da FCC. Eliminou as quatro erradas sem aquele sofrimento eterno entre a B e a D."],
      [150, "Vade Mecum de carne e osso", "150 da FCC. Você já lê a alternativa errada xingando o artigo certo de cabeça."],
      [300, "Sócio dos tribunais", "300 na FCC. Se sair edital de tribunal com essa banca, já pode até abrir um sorriso de canto."]
    ]],
    ["recover", "answer", "shield", "Virada de chave", "Acertar questões que já tinha errado antes", "t10-virada-de-chave", [
      [1, "Pagou a vergonha", "Errou antes, acertou agora. Nada como dar o troco na questão que te humilhou."],
      [3, "Cai duas vezes quem quer", "3 erros corrigidos. Errar uma vez é normal; cair no mesmo golpe duas vezes já é fetiche."],
      [6, "Sem massagem no ego", "6 questões recuperadas. Ficar só fazendo matéria que você já sabe é confortável, mas não aprova."],
      [12, "Virou o placar", "12 erros antigos viraram acerto. O assunto que te olhava torto finalmente baixou a bola."],
      [25, "Zero ponto dado de graça", "25 reviravoltas. Cada ponto que você ia perder no domingo agora tá voltando pra sua conta."],
      [50, "Reciclagem de trauma", "50 erros convertidos em acerto. Seu histórico de derrotas finalmente começou a dar lucro."],
      [100, "Vingança servida gelada", "100 questões recuperadas. A pegadinha voltou se achando esperta e saiu sem dente."]
    ]],
    ["theory", "theory", "book", "Teoria sem sono", "Carrosséis e Revisões Rápidas concluídos no feed", "t11-teoria-sem-sono", [
      [1, "Sobreviveu sem capotar", "Primeira revisão lida até o fim. Bem mais humano que abrir um PDF de 240 páginas e chorar."],
      [5, "Estudou esperando o iFood", "5 revisões fechadas enquanto o entregador tava \"saindo pra entrega\" há meia hora."],
      [12, "Sem enrolação", "12 revisões rápidas. Sem três páginas de história da Grécia Antiga que nunca caiu em prova."],
      [25, "Vacina contra o branco", "25 blocos revisados. Menos chance de ficar olhando pro teto da prova pensando \"eu sabia isso ontem\"."],
      [50, "Post-it pra quê?", "50 revisões no feed. Revisou na fila do banco melhor que muita gente com a parede coberta de papelzinho."],
      [100, "Polegar de ouro", "100 revisões concluídas. Seu dedo finalmente trabalha pro seu holerite, não pro engajamento alheio."],
      [200, "Enciclopédia de bolso", "200 revisões lidas. Trocou fofoca de famoso por súmula do STJ e nem sentiu abstinência."]
    ]],
    ["mastered", "answer", "star", "Assunto fechado", "Assuntos alcançando status \"Dominado\"", "t12-assunto-fechado", [
      [1, "Um trauma a menos", "1 assunto em Dominado. Já pode riscar esse da lista de coisas que te dão gastrite."],
      [2, "Saiu da recuperação", "2 assuntos dominados. A tela de Progresso finalmente parou de parecer boletim de fim de ano."],
      [4, "Fim da ilusão", "4 assuntos em Dominado. A diferença brutal entre \"assisti a aula\" e \"acerto quando cai\"."],
      [7, "Edital encolhendo", "7 assuntos dominados. Acabou a fase do \"ah, dessa matéria eu tenho uma noçãozinha\"."],
      [12, "Uma dúzia fechada", "12 assuntos em Dominado. Enquanto isso tem gente trocando a cor da planilha pela quinta vez no mês."],
      [18, "Sobrevivente real", "18 assuntos dominados. A maioria larga no terceiro e vai pesquisar \"como ganhar em dólar sem saber inglês\"."],
      [25, "Tarde demais pra desistir", "25 assuntos dominados. Agora já estudou demais pra largar tudo e abrir uma hamburgueria artesanal."]
    ]],
    ["expert", "answer", "crown", "Nível perito", "Assuntos alcançando status \"Perito\"", "t13-nivel-perito", [
      [1, "Dono da fase", "1 assunto em Perito. Se cair no domingo, esse ponto já entra no bolso antes de terminar de ler."],
      [2, "Não foi cagada não", "2 assuntos em Perito. Já não dá pra falar que deu sorte nas questões, você sabe mesmo."],
      [3, "Sorriso de canto", "3 assuntos no teto. Caiu na prova, você sorri baixinho enquanto metade da sala começa a suar."],
      [5, "Zero estudo fofo", "5 assuntos em Perito. Quem só compra caneta Stabilo e resumo pronto nunca viu essa barrinha cheia."],
      [8, "O chato que sabe tudo", "8 assuntos em Perito. Já tem licença pra corrigir o grupo de estudos (só tenta não perder os amigos)."],
      [12, "Vaga imediata vibes", "12 assuntos em Perito. Zero cara de quem fica rezando pra chamarem o cadastro reserva em 2030."],
      [18, "Já pode vender curso", "18 assuntos no teto. A banca vai ter que aprovar uma emenda constitucional na madrugada pra te segurar."]
    ]],
    ["saved", "save", "bookmark", "Caderno cirúrgico", "Cards salvos para revisão", "t14-caderno-cirurgico", [
      [1, "Chega de print perdido", "1 card salvo. Bem melhor que tirar print e perder no meio de 4.000 memes e fotos de boleto."],
      [3, "Arquivo crescendo", "3 cards no caderno. Seu eu desesperado da véspera da prova já mandou um obrigado."],
      [7, "Museu de pegadinhas", "7 cards salvos. Só as maldades que derrubam distraído, zero linguiça."],
      [15, "Curadoria de respeito", "15 cards guardados. Zero marca-texto neon rasgando a folha, 100% chance de cair de novo."],
      [30, "Kit sobrevivência", "30 cards no caderno. A revisão de sábado antes da prova tá pronta e não pesa 8 quilos na mochila."],
      [50, "Só falta abrir depois", "50 cards salvos. Promete que vai revisar isso aqui e não deixar mofando igual pasta de PDF baixado."],
      [100, "Cofre do aprovado", "100 cards selecionados. O resumo mais eficiente da sua vida e sem gastar 300 reais em papelaria."]
    ]],
    ["shared", "share", "share", "Boca a boca do Papiro", "Cards compartilhados / Desafios enviados", "t15-boca-a-boca-do-papiro", [
      [1, "Mandou a braba no zap", "1 card compartilhado. Vamos ver se o amigo acerta ou manda aquele clássico \"depois eu vejo\"."],
      [2, "Melhor que bom dia", "2 cards enviados. Prestando um serviço muito melhor pro grupo do que figurinha de bom dia com flor."],
      [4, "Terror do WhatsApp", "4 compartilhamentos. O grupo já trava quando vê \"digitando...\" com seu nome."],
      [8, "Salvando almas do Reels", "8 desafios mandados. Arrancando os amigos do brainrot na base da humilhação educacional."],
      [15, "Sommelier de pegadinha", "15 cards compartilhados. Espalhando caos jurídico no zap alheio com sorriso no rosto."],
      [25, "Influencer que presta", "25 compartilhamentos. Pelo menos você tá indicando algo que dá salário, não jogo do Tigrinho."],
      [40, "Sócio do churrasco", "40 cards enviados. Se um desses amigos passar, você já tem cadeira cativa e picanha garantida na posse."]
    ]],
  ];

  const secretData = [
    ["early", "answer", 50, "Madrugador sem Stories", "Responder 5 cards entre 05h e 06h59", "5 questões antes das 7h e não postou foto do relógio com \"pago\". Respeito máximo.", 1],
    ["night", "answer", 50, "Insônia produtiva", "Responder 5 cards entre 00h e 03h59", "Já que o sono foi de arrasta, pelo menos não ficou vendo vídeo de gente restaurando faca às 2h da manhã.", 2],
    ["lunch", "answer", 50, "PF e gabarito", "Responder 10 cards entre 12h e 13h59", "Arroz, feijão e 10 questões no almoço. Mais saudável que ver desgraça no jornal do meio-dia.", 3],
    ["early_goal", "answer", 80, "Café ainda pelando", "Bater a meta diária inteira antes das 08h", "Meta paga antes das 8h. Tá liberado passar o resto do dia se achando superior em silêncio.", 4],
    ["late_goal", "answer", 50, "No apagar das luzes", "Bater a meta diária entre 23h30 e 23h59", "Salvou a ofensiva aos 49 do segundo tempo. Emoção totalmente evitável, mas o coração aguentou.", 5],
    ["friday", "answer", 80, "Sextou no Diário Oficial", "Responder 10 cards numa sexta-feira entre 20h e 23h59", "Sexta à noite fazendo questão em vez de gastar um dinheiro que nem caiu na conta ainda. Livramento.", 6],
    ["saturday", "answer", 50, "Sábado sem migué", "Bater a meta diária num sábado", "Sábado pago enquanto a galera tá pagando 60 reais num copo de gelo com limão.", 7],
    ["sunday", "answer", 50, "Domingo de gente grande", "Bater a meta diária num domingo", "Domingo pago. A prova acontece no domingo, né? Estudar só de segunda a sexta nunca fez sentido.", 8],
    ["weekend", "answer", 120, "Fim de semana amassado", "Bater a meta no sábado e no domingo do mesmo fim de semana", "Sábado e domingo na conta. Se alguém falar que passar é sorte, tá liberado revirar o olho.", 9],
    ["double_goal", "answer", 80, "Dobrou a meta", "Responder o dobro da meta diária num único dia", "A meta já tava paga e você continuou. Finalmente um vício que não te quebra nem te dá ressaca.", 10],
    ["fifty", "answer", 120, "Cadê o freio?", "Responder 50 cards num único dia", "50 cards num dia só. O algoritmo do Instagram vai precisar fazer terapia depois desse abandono.", 11],
    ["comeback", "answer", 80, "Voltou das cinzas", "Atingir 3 dias de ofensiva após já ter perdido uma ofensiva anterior", "Perdeu a ofensiva e voltou sem fazer textão dramático de recomeço. Apenas sentou e resolveu.", 12],
    ["rebound", "answer", 80, "Tomou 3 e devolveu 3", "Errar 3 questões seguidas e acertar 3 seguidas na mesma sessão", "Apanhou três vezes, não tacou o celular na parede e meteu três acertos na volta. Queixo de aço.", 13],
    ["chaos", "answer", 80, "Só funciona no caos", "Errar uma Fácil (N1) e acertar uma Difícil (N3) logo em seguida", "Escorregou na fácil e macetou a difícil. Seu cérebro só liga o motor quando o negócio fica feio.", 14],
    ["same_discipline", "answer", 50, "Lê o comentário, pô!", "Acertar uma questão imediatamente após errar uma da mesma matéria", "Errou, leu a explicação em vez de rolar com raiva e já acertou a próxima. Milagre raro.", 15],
    ["rancor", "answer", 80, "Rancor produtivo", "Acertar na revisão uma questão que tinha errado em outro dia", "Lembra daquela questão que estragou seu humor? Hoje você passou por cima dela sorrindo.", 16],
    ["fgv_run", "answer", 120, "Frio na FGV", "Acertar 5 questões Padrão FGV seguidas sem errar", "5 da FGV em sequência sem coringar. Já pode botar \"saúde mental de ferro\" no currículo.", 17],
    ["cebraspe_run", "answer", 120, "O CEBRASPE chorou", "Acertar 8 questões Padrão CEBRASPE seguidas sem errar", "8 do CEBRASPE limpas. Nem aquela paranoia de \"tá fácil demais, deve ter pegadinha\" te travou.", 18],
    ["fcc_run", "answer", 120, "Limpeza na FCC", "Acertar 5 questões Padrão FCC seguidas sem errar", "5 da FCC na lata. A letra seca hoje tá descendo mais suave que água gelada.", 19],
    ["all_boards", "answer", 120, "Bateu nas três grandes", "Acertar pelo menos 1 FGV, 1 FCC e 1 CEBRASPE no mesmo dia", "Amassou FGV, FCC e CEBRASPE no mesmo dia. Venha a banca que vier, o susto já vai ser menor.", 20],
    ["four_disciplines", "answer", 80, "Salada de edital", "Responder cards de 4 matérias diferentes no mesmo dia", "4 matérias no mesmo dia sem misturar crase com competência da União. Cérebro tá rodando liso.", 21],
    ["filter_run", "answer", 80, "Na força do ódio", "Responder 15 cards seguidos da mesma matéria sem trocar de filtro", "15 seguidos na mesma disciplina. Ou você ama isso ou tá com raiva suficiente pra aprender na marra.", 22],
    ["mix", "answer", 80, "Sobreviveu à Mistura", "Responder 15 cards usando o feed \"Mistura\" numa única sessão", "15 no modo Mistura, pulando de Português pra Penal sem aviso. Caótico igual a prova real.", 23],
    ["personalize", "personalize", 50, "Sem matéria inútil", "Personalizar as disciplinas do feed pelo botão \"Personalizar\"", "Filtrou o feed pro seu edital. Chega de ficar acertando matéria que nem cai só pra inflar o ego.", 24],
    ["progress", "progress", 50, "Encarou a realidade", "Abrir a tela de Progresso e expandir os assuntos de 3 matérias diferentes", "Foi olhar os números reais em vez de viver na ilusão do \"tô indo bem\". Coragem de poucos.", 25],
    ["save_error", "save", 50, "Abraçou o próprio erro", "Salvar no Caderno uma questão que acabou de errar", "Salvou a questão que errou em vez de fingir que nunca aconteceu e rolar bem rápido. Maturidade rara.", 26],
    ["saved_review", "answer", 80, "O caderno não mofou", "Revisar e acertar 5 cards que estavam salvos no Caderno", "Não salvou só pra acalmar a consciência: voltou lá, revisou e acertou. Espécie em extinção.", 27],
    ["carousel_next", "answer", 50, "Foco de mais de 8s", "Chegar ao último slide de um carrossel e acertar a questão seguinte", "Leu o carrossel até o último slide e já acertou a questão. A cura do TikTok é real.", 28],
    ["report", "report", 120, "Fiscal de edital", "Ter 1 sinalização de erro validada pela equipe", "Achou erro de verdade e ainda ajudou o app. O tipo de pessoa que lê até o rodapé do edital.", 29],
    ["share_n3", "share", 80, "Biscoito merecido", "Compartilhar um card logo depois de acertar uma questão Difícil (N3)", "Acertou uma difícil e mandou pros amigos \"só pra mostrar uma coisa\". A gente sabe o que você fez aí.", 30],
  ];

  const trails = trailData.map(([id, event, icon_key, title, condition, badgeName, goals]) => Object.freeze({
    id, title, condition, icon_key,
    levels: Object.freeze(goals.map(([goal, name, phrase], index) => Object.freeze({
      id: id + "_" + (index + 1), metric: id, event, tier: index + 1, goal,
      xp: levelXp[index], name, phrase, condition, icon_key, badge_image: `assets/achievements/${badgeName}.webp`
    })))
  }));
  const secrets = secretData.map(([id, event, xp, name, condition, phrase, badgeNumber]) => Object.freeze({
    id: "secret_" + id, metric: id, event, tier: "secret", goal: 1, xp, name, condition, phrase,
    icon_key: "star", badge_image: `assets/achievements/s${String(badgeNumber).padStart(2, "0")}.webp`
  }));
  const entries = Object.freeze([...trails.flatMap(trail => trail.levels), ...secrets]);
  const byId = Object.freeze(Object.fromEntries(entries.map(entry => [entry.id, entry])));
  const catalog = Object.freeze({ trails: Object.freeze(trails), secrets: Object.freeze(secrets), entries, byId });
  (root.Papiragram ||= {}).achievementCatalog = catalog;
  if (typeof module !== "undefined" && module.exports) module.exports = catalog;
})(typeof window !== "undefined" ? window : globalThis);
