# Papiro IA

**Papiragram · Dopamina que aprova.** Conheça o feed de estudo ativo gamificado para concursos públicos e suas diretrizes de marca. [Papiragram](reels.html) · [Marketing e marca](docs/MARKETING_AND_BRANDING.md)

Plataforma estática offline-first (HTML, CSS e JS puros) para estudo ativo de concursos públicos com mapas mentais interativos, baterias cronometradas, caderno de erros, simulado misto e painel de evolução.

> **Marca:** **Papiro IA** (do verbo *papirar*, estudar com foco e método) · Subtítulo padrão: *Estudo ativo para concursos* · Ícone oficial (pergaminho com linhas de anotação + faísca IA): [assets/brand/papiro-icon-512.png](assets/brand/papiro-icon-512.png), [favicon.ico](favicon.ico) e [manifest.webmanifest](manifest.webmanifest).

## Telas do sistema

- **[index.html](index.html)** — Acervo principal por matéria e assunto, busca, filtros customizados, termômetro de domínio real, notas por assunto, modal de estatísticas (`Zerar bateria`, `Só erradas`, `Só inéditas`) e backup/restauração em JSON.
- **[caderno-erros.html](caderno-erros.html)** — Fila de erros e chutes (2 acertos sem chute superam a questão), treino focado no estilo Tec (`1x seleciona · 2x risca`), `← Anterior`, nota pessoal na questão e remoção com toast de `Desfazer` (4s).
- **[simulado.html](simulado.html)** — Montador de simulado misto por fonte (`Banco completo` ou `Só erros & chutes`), matérias, assuntos, formato (`Tudo`, `Treino rápido`, `Nível banca`) e quantidade (`10Q` a `100Q`).
- **[painel.html](painel.html)** — Painel consolidado de evolução: 4 KPIs gerais, comparativo por matéria, ranking de pontos fracos, gráfico de evolução recente e últimas baterias realizadas.
- **[guia.html](guia.html)** — Guia visual da metodologia, fluxo em 5 passos, atalhos das baterias, uso de PDFs e prompts prontos para copiar.
- **`bateria.html` e `mapa.html`** — Leitores dinâmicos que carregam baterias e mapas mentais da biblioteca privada do usuário (`mh-estudos-library`), com sincronização por conta no Supabase.

## Recursos das baterias e mapas

- **Modos Treino e Prova:** feedback imediato no Modo Treino; navegação livre, pulo (`Pular →`), alteração de resposta e consolidação apenas em `Finalizar prova` no Modo Prova.
- **Fluxo estilo Tec:** `1` clique/tecla seleciona, `2` risca a alternativa, `3` desrisca; confirmação por `Responder` ou `Enter`.
- **Navegação e revisão:** botão `← Anterior`, grade rápida `1..N` (`G`), bandeirinha `Revisar` (`M`), anotação pessoal por questão (`N`), `Estou na dúvida / chutei` (`0`), `Modo Zen` (`Z`), `Pausar` (`P`) e `Sem salvar`.
- **Atalhos e proteção:** `keydown` ignora atalhos quando o foco está em campos de texto (`INPUT`, `TEXTAREA`, `SELECT`).
- **Toast de desfazer (4s):** disponível em `Já dominei`, `Limpar caderno`, `Zerar bateria` e `Limpar histórico`.
- **Tema claro e escuro:** alternância rápida pelo botão sol/lua na barra superior (`mh-estudos-theme`).

## Estrutura de pastas

```text
Papiro.IA/
├── index.html
├── caderno-erros.html
├── simulado.html
├── painel.html
├── AGENTS.md                  # Instruções para Codex, Claude Code e Antigravity
├── CLAUDE.md                  # Aponta para AGENTS.md
├── core/
│   ├── bateria-engine.js      # Engine das baterias (window.mhInitBateria)
│   ├── mapa-engine.js         # Engine dos mapas mentais (window.mhInitMapa)
│   ├── estudos-runtime.js     # Persistência localStorage (mh-estudos-*), toast e backup
│   ├── sync.js                # Sincronização opcional na nuvem (Supabase, sem SDK)
│   ├── sync-config.js         # URL e chave anon do Supabase (vazio = só local)
│   ├── catalog.js             # Catálogo dinâmico montado a partir de mh-estudos-library
│   └── library.js             # Biblioteca privada do usuário (criar, importar e exportar JSON)
├── design-system/
│   ├── tokens.css / tokens.json
│   ├── componentes.css
│   ├── REGRAS.md / CHECKLIST.md
│   ├── fonts/                 # Inter local
│   ├── icons/                 # Lucide local
│   └── tools/                 # check-design-system.py, check-bateria.py, check-catalog.py
├── docs/
│   ├── fundamentacao-metodologica.md  # Base científica e pedagógica do Papiro IA
│   └── supabase.md                    # Passo a passo para sincronização na nuvem
└── metodologia/               # Pedagogia GrillMe, padrão de bancas e templates HTML
```

## Papiragram e publicação

O feed é publicado em `/reels.html`. A rota curta `/reels` redireciona para o mesmo endereço. O código compartilhado vive em `core/`, o shell de navegação em `core/papiragram-shell.js` e as funções de desafio em `api/`.

A Vercel roda `node tools/build-public.cjs` e serve `dist/`. O empacotamento preserva o app em HTML, CSS e JavaScript puros. Seeds, migrations, documentação, ferramentas e fixtures de desenvolvimento ficam no repositório. O cache do service worker é gerado com as URLs e os hashes dos arquivos publicados.

## Documentação Obrigatória de Produto e Marca

- Texto de interface, notificações, conquistas, mensagens de erro e revisão de tom: consulte [Marca e tom de voz](docs/BRAND_AND_VOICE.md), incluindo o Filtro Anti-IA e os termos proibidos.
- Landing page, onboarding persuasivo, anúncios e respostas a objeções: consulte [Público e copywriting](docs/AUDIENCE_AND_COPY.md).
- Limite de 15 cards por dia no Grátis, paywall, planos de R$ 19,90/mês e R$ 199,90/ano e regras de acesso: consulte [Monetização e paywall](docs/MONETIZATION_AND_PAYWALL.md).
- Cards compartilháveis em 9:16, Web Share API e crescimento orgânico: consulte [Crescimento e distribuição](docs/GROWTH_AND_DISTRIBUTION.md).

As constantes em `core/brand.js` alimentam a interface e o compartilhamento. Os testes de publicação conferem os títulos e descrições estáticas usados pelo navegador, pelas redes sociais e pelos manifests.

## Como rodar localmente

```powershell
python -m http.server 8765
```

Acesse `http://localhost:8765/index.html` para o Acervo ou `http://localhost:8765/reels.html` para o feed. Use `/reels.html?teste-onboarding=1` no servidor local para abrir a simulação de onboarding.

## Validação

### Contas de demonstração

Use Node.js 22 ou superior. Configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `DEMO_PASSWORD` no ambiente. Para carregar um arquivo local de variáveis ignorado pelo Git, use `node --env-file=.env.local` no lugar de `node`.

```powershell
node scripts/seed-demo-users.mjs --dry-run
node scripts/seed-demo-users.mjs --email teste@teste.com
node scripts/seed-demo-users.mjs --email demo1@papiragram.app --email demo2@papiragram.app
```

O dry-run consulta o catálogo e valida o plano sem gravar dados. Para rodar sem acesso ao Supabase, use `--dry-run --fixture`. O login padrão é `teste@teste.com`. A senha também pode ser passada com `--password` e deve atender à política configurada no Supabase Auth.

A execução real cria ou recria apenas contas que o próprio utilitário marcou como contas de demonstração, com acesso PRO e histórico independente. O edital compartilhado **Papiragram · Ciclo de Demonstração** fica ativo para alimentar as telas de Progresso e pode aparecer na seleção de editais. O reset é feito em etapas pela API. Se a execução falhar, execute novamente com a mesma conta para reconstruir o histórico. O script nunca imprime as senhas nem a credencial administrativa.

### Validadores estáticos

```powershell
node design-system/tools/check-papiragram-css.js
python design-system/tools/check-design-system.py .
python design-system/tools/check-bateria.py .
python design-system/tools/check-catalog.py .
node --test --test-isolation=none tests/*.test.cjs
```
