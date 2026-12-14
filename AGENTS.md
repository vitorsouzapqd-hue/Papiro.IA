# AGENTS.md · Papiro IA & Papiragram

Projeto estático offline-first (**HTML/CSS/JS puros, sem transpilação TS**) para estudo ativo de concursos (**Papiro IA** + **Papiragram**). Priorize economia extrema de tokens e zero regressão.

## 1. Mapa oficial do repositório (leia apenas os arquivos da tarefa)
- **Marca Papiragram:** slogan **Dopamina que aprova.** Use `core/brand.js` e consulte [Marketing e marca](docs/MARKETING_AND_BRANDING.md).
- **Mapa:** Seção 2 de `docs/ESTADO_DO_SISTEMA.md` (acervo offline, shell mobile 480px, `api/`, `server/`, `tools/build-public.cjs`, `sw.js`, `design-system/`, `supabase/`, `metodologia/`, `factory/`) e `docs/MAPA_DE_FUNCOES.md`.
- **Segurança:** `fontes/` e `local-factory/` são ignorados no `.gitignore`; **nunca versionar nem enviar ao Storage**.

## 2. Roteamento cirúrgico (NÃO leia docs fora da rota abaixo)
- **Economia de tokens:** Consulte `docs/MAPA_DE_FUNCOES.md` antes de abrir arquivos grandes ou migrations antigas; rode `node tools/gen-code-map.cjs` após alterações estruturais.
- **Explicar assunto, analisar erros ou ler PDFs de `fontes/`:** leia `metodologia/pedagogia-grillme.md`.
- **Gerar Bateria ou Mapa Mental:** leia `metodologia/padrao-baterias.md` (ou `padrao-mapas.md`), `metodologia/perfil-bancas.md`, `metodologia/padrao-formatacao-escaneavel.md` e o template HTML correspondente.
- **Operar ou evoluir a Fábrica de Conteúdo / MRP:** leia `factory/skills/*.md` (apenas a skill da etapa) e `core/papiragram-contracts.js`.
- **Editar Telas/UI do Papiragram (`reels.html`, `progresso.html`, `studio.html`, `loja.html`, `ligas.html`):** leia **apenas** `docs/padrao-visual-telas.md` e `design-system/PADRAO-PAPIRAGRAM.md` (mais `docs/ARQUITETURA-ESCALA-PAPIRAGRAM.md` se adicionar `<script>`).
- **Aconselhamento técnico:** `/aconselhador` (Antigravity) e `$aconselhador` (Codex). Se o texto incluir `/aconselhador`, `$aconselhador` ou `Ative o aconselhador`, trate como ativação explícita: leia `.agents/skills/aconselhador/SKILL.md`, comece por `docs/ESTADO_DO_SISTEMA.md` e mantenha modo somente leitura.

## Documentação Obrigatória de Produto e Marca
- Texto de UI, notificações, conquistas, erros e tom: [Marca e tom de voz](docs/BRAND_AND_VOICE.md) (inclui Filtro Anti-IA e termos proibidos).
- Landing, onboarding, anúncios e objeções: [Público e copywriting](docs/AUDIENCE_AND_COPY.md).
- Limite de 15 cards/dia no Grátis, paywall e planos (R$ 19,90/mês e R$ 199,90/ano): [Monetização e paywall](docs/MONETIZATION_AND_PAYWALL.md).
- Cards compartilháveis 9:16, Web Share API e crescimento orgânico: [Crescimento e distribuição](docs/GROWTH_AND_DISTRIBUTION.md).

## 3. Regras permanentes de arquitetura e domínio
1. **Stack JS/Node pura:** `core/*.js` e `factory/scripts/*.cjs` em JS puro (Node e navegador, sem transpilação), módulos abaixo de ~500 linhas.
2. **Proficiência e Dados:** Respeitar `core/papiragram-contracts.js` e os valores de `status` (arquivamento suave `'arquivado'`, nunca `DELETE` em massa). Agregação O(1) na escrita (proibido varrer `user_card_interactions` em leituras analíticas). Micro-checks de Carrosséis, Enquetes e Motivacionais não pontuam nem entram no Caderno de Erros.
3. **Fábrica/MRP e Carrosséis v2:** Metas automáticas (P=25, M=50, G=100 objetivas; 40/40/20), `--quantity 10|20|25` (padrão `20`) e `--batch` em [Fábrica v2](factory/README.md). Carrosséis com 8 a 10 telas e micro-check final em [Metodologia de carrosséis](docs/METODOLOGIA-CARROSSEIS.md).
4. **PDFs (`fontes/`):** Nunca registrar em `core/catalog.js` nem ler PDFs inteiros; extrair por intervalo sanitizando copyright, dados pessoais e páginas em branco.
5. **Design System, Padrão Visual e Reutilização de UI:**
   - Antes de editar UI, consulte `docs/padrao-visual-telas.md` e `design-system/PADRAO-PAPIRAGRAM.md`. Reutilize componentes/renderizadores compartilhados (modais, drawers, chips, botões, badges, progresso, estados vazios, prévia/exportação de Stories) ou extraia componente para evitar duplicação; se faltar equivalente, componha com classes e tokens oficiais.
   - Superfície plana contínua anti-caixas (`.pg-native-*`, divisores sutis, `.pg-native-header`, `.pg-native-row`). Proibido botões em CAIXA ALTA, cards pesados empilhados ou topbars `← FEED`.
   - Use apenas tokens `var(--...)` (`design-system/tokens.css`) e classes `.ig-*`/`.pg-*`/`mh-*`; proibido `#hex`, `rgb()`, `hsl()` ou fontes externas. Suporte obrigatório a `data-theme="light"` e `"dark"`, layout mobile, foco e teclado.
   - Parser único `Papiragram.appendRichText` / `fmtRich()` sem `innerHTML` dinâmico.
   - No relatório final, cite cada componente reaproveitado (com arquivo de origem) e, para elementos novos, justifique a necessidade e informe como foram validados.
6. **Formatação Escaneável e Microcopy:** Máximo 2 frases por parágrafo, 1 ideia por bloco, listas com `•` ou `1.` e máx. 1–2 termos em CAIXA ALTA por bloco. **Proibido usar travessões (—)** em textos, explicações, questões ou telas (use vírgula, ponto ou parênteses). Formatos PT-BR (`1.200`, `1,40`, `dd/mm`); UI em tom franco de amigo concurseiro e enunciados/comentários formais de banca.
7. **Persistência e Teclado:** Chaves `localStorage` começam com `mh-estudos-` (incluir em `SYNC_KEYS` de `core/sync.js` se sincronizarem). Atalhos de `keydown` ignoram `INPUT`, `TEXTAREA` e `SELECT`.

## 4. Validação obrigatória antes de concluir
- Toda mudança em `.html`, `.css` ou `core/*.js` exige rodar `node tools/build-public.cjs` para atualizar hashes/versão em `sw.js` e `dist/`.
- Rode todos os validadores a partir da raiz e corrija qualquer erro até todos retornarem código 0:

Get-ChildItem core\*.js | ForEach-Object { node --check $_.FullName }
node --check sw.js
node design-system/tools/check-papiragram-css.js
python design-system/tools/check-design-system.py .
python design-system/tools/check-bateria.py .
python design-system/tools/check-catalog.py .
node --test --test-isolation=none tests/*.test.cjs

- **Proibido rodar testes E2E autônomos** (Playwright, Puppeteer ou navegador headless) sem pedido explícito do usuário.

## 5. Manutenção do Mapa Vivo
- Ao alterar schema do banco (migrations, tabelas, RPCs, RLS), contratos, telas principais, build ou Fábrica, atualize apenas as seções afetadas de `docs/ESTADO_DO_SISTEMA.md` com data e referência verificadas. Mantenha-o abaixo de ~100 linhas e ~8 KB, com a Seção 5 limitada às 3–4 entregas mais recentes (2–3 linhas cada).
- Ajustes visuais menores e correções pontuais de texto dispensam atualização. Em `/aconselhador`, a manutenção cabe ao executor em outro chat.
