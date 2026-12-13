# Guia Rápido do Produto · Papiragram & Papiro IA

Visão geral e direta do que o aplicativo oferece hoje, organizada por tela e fluxo de uso. Para detalhes técnicos de código, banco ou regras de copy, consulte os documentos específicos citados em cada seção.

---

## 1. Ecossistema Papiragram (App Mobile / Feed)

Interface mobile-first (`480px`) acessível em `reels.html`, `progresso.html`, `loja.html`, `ligas.html` e `studio.html`, unificada pelo dock inferior de **5 rotas**: **Treinar**, **Simulado**, **Feed**, **Progresso** e **Perfil**.

### 1.1 Feed (`reels.html`)
- **Topo e troca de modo (`Papiragram ⌄`):** alterna entre **Para você** (fila adaptativa guiada por proficiência, FSRS e ciclo) e **Feed Personalizado** (filtros manuais escolhidos pelo aluno), além de exibir indicadores limpos de **Nível**, **Ofensiva** e **Vidas** (quando não-Pro).
- **Stories do Ciclo:** faixa horizontal (no modo *Para você*) com **Meu Ciclo** (abre seleção de matérias), **Mistura** (`ALL`) e atalhos para as disciplinas ativas do aluno.
- **Formatos de cards no feed:**
  - **Questões objetivas:** Certo/Errado (CEBRASPE / Papiragram) e Múltipla Escolha A–E (FGV / FCC), com comentário técnico, base normativa (quando disponível) e ponto-chave.
  - **Carrosséis (8 a 10 telas):** conteúdo estruturado com gancho, regras, exceção/pegadinha, exemplos, resumo/mnemônico e micro-check interativo na última tela (não pontua na proficiência nem vai para o Caderno de Erros).
  - **Flashcards, Posts curtos, Enquetes e Posts com imagem:** formatos complementares de revisão rápida e engajamento.
- **Protocolo Sanduíche:** ao errar uma questão no feed, o motor pode inserir remediação imediata para fixação.
- **Onboarding e Modo Convidado:** fluxo inicial de configuração do ciclo/bancas e funil de entrada para visitantes ou links de desafio compartilhado (`?simulado=<token>`).

### 1.2 Treinar (`reels.html?tab=treinar`)
- **Busca unificada:** pesquisa rápida por termos, leis (`legal_refs`), assuntos e enunciados, com sugestões prontas e atalho para entrar em **Modo Foco** no recorte pesquisado.
- **Até Errar (Sequência Invicta):** modo de corrida contínua que encerra no primeiro erro. Permite **Jogar agora** (todas as matérias/bancas) ou **Filtrar** (recorte por matéria/banca, visualização de recordes e compartilhamento do recorde em Story 9:16).
- **Cadernos:**
  - **Caderno de Erros:** exibe contagem de pendentes e abre a fila dedicada de revisão de erros.
  - **Salvos:** reúne os cards salvos pelo usuário, com opção de fila de revisão (recurso Pro quando aplicável).
- **Catálogo de Matérias:** acordeão navegável por disciplina e assunto para iniciar estudo focado diretamente no tópico escolhido.

### 1.3 Simulado (`reels.html?tab=simulado`)
- **Montagem personalizada:** escolha de matérias/assuntos, bancas, nível (N1/N2/N3), quantidade (`1` a `50` questões), regra de pontuação (incluindo regra CEBRASPE) e cronômetro (`free`, `exam` ou `manual`).
- **Execução silenciosa:** navegação entre questões, riscador de alternativas em múltipla escolha, marcação de dúvida, opção de deixar em branco no CEBRASPE e mapa rápido (`1..N`).
- **Pós-prova e compartilhamento:** relatório com **Resumo** e **Gabarito**, radar de tempo perdido (top 3 questões mais lentas), histórico de simulados anteriores, retomada de rascunho e geração de link de **Simulado Compartilhado** (`?simulado=<token>`, criação restrita a Pro) ou card Story 9:16.

### 1.4 Progresso (`progresso.html`)
- **Resumo do ciclo:** mostra assuntos dominados, assuntos em andamento, precisão geral e barra segmentada nos 5 estágios de proficiência, com atalho para **Editar ciclo** e guia explicativo (`?`).
- **Lista por matéria e assunto:** acordeão por disciplina com contagem de tentativas, percentual de acerto e filtros (`Todos`, `Revisar`, `Em andamento`). Tocar em um assunto abre o **Modo Foco** no feed (`reels.html?node=<uuid>&foco=1`).
- **Conquistas, XP e Ofensiva:** modal unificado com 15 trilhas de 7 níveis, 30 conquistas secretas, mapa de atividade (heatmap das últimas 12 semanas) e exportação de cards 9:16 (PNG `1080×1920`) para Stories.

### 1.5 Perfil (`reels.html?tab=perfil`)
- **Identidade e atalhos:** foto/avatar, nome, nível, barra de XP, ofensiva e acesso rápido a Conquistas e Progresso por Assunto.
- **Preferências:** edição de **Meu Ciclo / Edital**, alternância de **Tema claro/escuro** e controle de **Sons e vibração**.
- **Sua conta:** gestão de e-mail/senha, status da **Assinatura** (Grátis vs. Pro), logout e acesso ao **Studio** (apenas para administradores).

### 1.6 Loja e Ligas (`loja.html` e `ligas.html`)
- **Loja (`loja.html`):** economia interna com moedas, compra de itens (`store_items`), inventário (`user_inventory`) e Cofre do Papiro. *(Atualmente com aviso visual "Em breve" preservado na interface).*
- **Ligas (`ligas.html`):** ranking semanal por XP, ligas públicas e criação/entrada em ligas privadas por código de convite. *(Atualmente com aviso visual "Em breve" preservado na interface).*

### 1.7 Monetização e Acesso (Grátis vs. Pro)
- **Plano Grátis:** limite de **15 cards por dia** (quando a política `enforce_freemium` está ativa no backend), mantendo XP, ofensiva, conquistas e compartilhamento em Stories liberados.
- **Papiragram Pro:** volume ilimitado, filtros avançados por banca/matéria/assunto/nível, fila dedicada do Caderno de Erros, Salvos ilimitados com revisão e criação de links de Simulado Compartilhado.
- **Checkout:** planos de **R$ 19,90/mês** e **R$ 199,90/ano**, integrados via Asaas (`api/create-checkout.js` e `api/payment-webhook.js`).

### 1.8 Studio Editorial (`studio.html` — apenas Admins)
- **Catálogo e Matriz P1/P2/P3:** visão da cobertura de cards por disciplina/assunto e por edital ativo, com exportação em CSV e Markdown.
- **MRP Editorial e Fila de Revisão:** planejamento de lacunas por folha ativa (metas P = 25, M = 50, G = 100 questões objetivas), revisão individual de lotes da Fábrica v2 (aprovar, editar, devolver para correção ou marcar exemplo ouro) e arquivamento seguro de legado.
- **Radar & Curadoria e Importador JSON:** filtragem por status e denúncias de usuários, moderação em lote e importação direta de cards JSON validados.

---

## 2. Acervo Offline Papiro IA

Conjunto de páginas estáticas offline-first (`localStorage` com prefixo `mh-estudos-*` e sincronização opcional via Supabase `user_state`) focado em estudo aprofundado com baterias longas e mapas mentais.

- **[index.html](file:///d:/Papiro.IA/index.html) (Acervo Principal):** listagem por matéria e assunto, busca, filtros customizados, termômetro de domínio real, anotações por assunto, modal de estatísticas (`Zerar bateria`, `Só erradas`, `Só inéditas`) e backup/restauração em JSON.
- **[bateria.html](file:///d:/Papiro.IA/bateria.html) (Leitor de Baterias):** executa baterias em **Modo Treino** (feedback imediato) ou **Modo Prova** (entrega ao final). Suporta fluxo estilo Tec (selecionar e riscar alternativas), marcação de dúvida/chute, anotação por questão, grade rápida (`1..N`), Modo Zen, pausa e atalhos de teclado.
- **[mapa.html](file:///d:/Papiro.IA/mapa.html) (Leitor de Mapas Mentais):** exibe mapas mentais interativos vinculados à biblioteca privada do usuário (`mh-estudos-library`).
- **[caderno-erros.html](file:///d:/Papiro.IA/caderno-erros.html) (Caderno de Erros):** fila de questões erradas ou marcadas como chute (2 acertos sem chute superam a questão), com anotação pessoal e botão de remoção com `Desfazer` (4s).
- **[simulado.html](file:///d:/Papiro.IA/simulado.html) (Simulado Misto):** montagem de provas mistas por fonte (`Banco completo` ou `Só erros & chutes`), matérias, assuntos, formato e quantidade (`10Q` a `100Q`).
- **[painel.html](file:///d:/Papiro.IA/painel.html) (Painel de Evolução):** 4 KPIs gerais, comparativo por matéria, ranking de pontos fracos, gráfico de evolução recente e histórico das últimas baterias.
- **[guia.html](file:///d:/Papiro.IA/guia.html) (Guia da Metodologia):** passo a passo do método de estudo, atalhos das baterias, orientações para uso de PDFs e prompts prontos.

---

## 3. Onde consultar mais detalhes
- **Estado técnico atual, tabelas e RPCs:** [ESTADO_DO_SISTEMA.md](file:///d:/Papiro.IA/docs/ESTADO_DO_SISTEMA.md)
- **Navegação e shell do Papiragram:** [arquitetura-navegacao-shell.md](file:///d:/Papiro.IA/docs/arquitetura-navegacao-shell.md)
- **Progresso e motor de proficiência:** [arquitetura-progresso.md](file:///d:/Papiro.IA/docs/arquitetura-progresso.md)
- **Monetização e paywall:** [MONETIZATION_AND_PAYWALL.md](file:///d:/Papiro.IA/docs/MONETIZATION_AND_PAYWALL.md)
- **Studio Editorial e Fábrica v2:** [arquitetura-studio.md](file:///d:/Papiro.IA/docs/arquitetura-studio.md) e [factory/README.md](file:///d:/Papiro.IA/factory/README.md)
