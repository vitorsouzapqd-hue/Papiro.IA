# Especificação de Engenharia — Fábrica de Conteúdo v2 & Orquestrador MRP (Papiragram)

**Versão:** 2.0 (Arquitetura Híbrida Local-First)  
**Stack de Operação:** IDE Antigravity (Local) + Scripts Node/TypeScript (CLI) + Skills Nativas (`.md`) → GitHub → Vercel (App + Studio Editorial) + Supabase (PostgreSQL)  
**Escopo deste Documento:** Arquitetura completa dos **18 submotores** (1 Camada Gestora + 4 Etapas), preparação integral do banco de dados para as **3 Releases** e especificação executável completa da **Release 1 (Fábrica MVP)**.

---

## 1. Cláusula de Integridade, Segurança e Migração Aditiva (OBRIGATÓRIO)

Antes de qualquer alteração no repositório, o agente de engenharia deve obedecer rigorosamente às 6 travas abaixo:

1. **Preservação Absoluta do Motor de Proficiência v2:** É estritamente proibido alterar, renomear ou remover tabelas de interação (`user_card_interactions`), fórmulas de cálculo de maestria (`Dominado` / `Perito`), trava condicional de `Perito`, regras do Caderno de Erros ou RPCs definidas em `prompt-motor-proficiencia-v2.md`.
2. **Migração 100% Aditiva:** Toda evolução na tabela `feed_cards` deve usar `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` com `NULL` permitido ou valor padrão seguro. Nenhum dado ou coluna existente pode ser quebrado.
3. **Isolamento de Formatos Não Avaliativos:** Micro-checks do último slide de Carrosséis, Enquetes (`poll`) e cards Motivacionais (`motivational`) devem gravar `counts_for_proficiency = false` e **nunca** podem alimentar o cálculo de proficiência nem o Caderno de Erros.
4. **Imutabilidade de Cards Publicados:** Nunca executar `UPDATE` destrutivo no enunciado, alternativas ou gabarito de um card que já possua interações registradas. Atualizações futuras (ex.: mudança de lei) devem marcar o card antigo como `status = 'archived_outdated'` e inserir um novo registro apontando `supersedes_card_id = old_id`.
5. **Substituição Segura do Acervo Legado:** Nunca usar `DELETE` em massa nos cards antigos gerados sem apostila. A substituição ocorre por `node_id`, marcando cards legados (`dossier_id IS NULL`) como `status = 'archived'` somente após a publicação do novo lote daquele assunto.
6. **Privacidade, LGPD e Direitos Autorais:** A pasta `/local-factory/` deve ser adicionada ao `.gitignore` raiz no primeiro passo. Nenhum PDF original do *Caderno do Aprovado*, página PNG ou texto bruto contendo dados pessoais do comprador (nome/e-mail) pode ser versionado no GitHub, enviado à Vercel ou salvo no Supabase Storage.

---

## 2. Arquitetura Híbrida Local-First (Por que Local + Vercel)

A operação separa claramente **produção industrial (local no PC)** de **curadoria/consumo (nuvem na Vercel)**:

| Camada | Onde Roda | Responsabilidade | Versionado no Git? |
| :--- | :--- | :--- | :---: |
| **Fontes Brutas (PDFs)** | `/local-factory/sources/` (Disco local) | Armazena os PDFs do *Caderno do Aprovado* (ex.: PDF único de 515 págs.). | **NÃO** (`.gitignore`) |
| **Workspaces de Lote** | `/local-factory/workspaces/<node_id>/` | Checkpoints locais em disco (`00-order.json` até `06-validation-report.json`). Permite retomar qualquer etapa sem retrabalho. | **NÃO** (`.gitignore`) |
| **Fábrica de Conteúdo** | `/factory/` (CLI Node/TS + Skills `.md` no Antigravity) | Sanitiza PDF, extrai Dossiê Atômico, gera lotes de questões e formatos de feed, valida em TypeScript e faz `upsert` no Supabase. | **SIM** (Código e Skills) |
| **Studio Editorial** | Vercel (Web) + Supabase | Painel MRP de estoque, fila de revisão com alertas amarelos (`qa_flags`), aprovação em 1 clique e gestão de quarentena. | **SIM** |
| **App Papiragram** | Vercel (Web/PWA) + Supabase | Feed estilo rede social (~1h/dia), renderizador nativo de Carrosséis/KaTeX e Motor de Proficiência v2. | **SIM** |

> **Extensibilidade Futura:** Os arquivos em `/factory/skills/*.md` funcionam nativamente como instruções para o agente do Antigravity (custo zero de API externa na Fase 1), mas mantêm contratos JSON estritos (Zod) para que um runner de API externa (Gemini/Claude/OpenAI) possa ser plugado posteriormente sem alterar o pipeline.

---

## 3. Mapa Completo dos 18 Submotores e Faseamento (Releases 1, 2 e 3)

A fábrica separa **código determinístico (SQL/TypeScript — custo zero de IA)** de **raciocínio pedagógico (Skills `.md`)**.

| Camada / Etapa | ID | Submotor | Natureza | Release |
| :--- | :---: | :--- | :--- | :---: |
| **Camada 0 · Gestão** | `0.1` | **Planejador de Estoque (MRP Editorial)** | Determinístico (SQL RPC + CLI) | **R1** |
| | `0.2` | **Gerenciador de Checkpoints Locais** | Determinístico (CLI TS em disco) | **R1** |
| **Etapa 1 · Ingestão** | `1.0` | **Pré-Processador e Sanitizador de PDF** | Determinístico (Node + `pdfjs-dist`) | **R1** |
| | `1.1` | **Mapeador de Taxonomia (Sumário → `node_id`)** | Híbrido (Script TS + Skill) | **R2** |
| | `1.2` | **Leitor Multimodal Seletivo (Visão + Texto)** | Híbrido (Export PNG seletivo + IDE) | **R1** |
| | `1.3` | **Extrator de Dossiê Atômico** | IA (`01-extrator-dossie.md`) | **R1** |
| | `1.4` | **Arquiteto de Ramificação e Ângulos (`sub_angle`)** | IA (`02-arquiteto-angulos.md`) | **R1** |
| **Etapa 2 · Questões** | `2.1a` | **Motor Estilo Papiragram (4–6s)** | IA (`03-fabrica-questoes.md`) | **R1** |
| | `2.1b` | **Motor Estilo CEBRASPE (Certo/Errado)** | IA (`03-fabrica-questoes.md`) | **R1** |
| | `2.1c` | **Motor Estilo FGV (Micro-caso prático)** | IA (`03-fabrica-questoes.md`) | **R1** |
| | `2.1d` | **Motor Estilo FCC (Literalidade técnica)** | IA (`03-fabrica-questoes.md`) | **R1** |
| | `2.1e` | **Curador de Questões Reais (Badge oficial)** | IA (`06-motivacional-e-reais.md`) | **R2** |
| | `2.2` | **Solucionador Lógico-Matemático (KaTeX)** | IA (Integrado à Skill `03`) | **R1** |
| | `2.3` | **Motor de Comentário Didático + Tags** | IA (Integrado à Skill `03`) | **R1** |
| | `2.4` | **Revisor Adversarial ("Resolvedor Cego")** | IA (`05-revisor-adversarial.md`) | **R2** |
| **Etapa 3 · Retenção** | `3.1` | **Gerador de Carrosséis (8–10 slides + Check)** | IA (`04-fabrica-retencao.md`) | **R1** |
| | `3.2` | **Gerador de Flashcards (Timer 10s)** | IA (`04-fabrica-retencao.md`) | **R1** |
| | `3.3` | **Gerador de Pílulas (Tweets) e Enquetes** | IA (`04-fabrica-retencao.md`) | **R1** |
| | `3.4` | **Gerador Motivacional por Carreira** | IA (`06-motivacional-e-reais.md`) | **R2** |
| | `3.5` | **Vinculador de Remediação (`cluster_id`)** | Determinístico (Coluna R1 / Feed R2) | **R2** |
| **Etapa 4 · Quality** | `4.1` | **Validador Automático Pré-Studio** | Determinístico (Zod + Regras TS) | **R1** |
| | `4.2` | **Sentinelas de Produção (Quarentena + Recalibração)** | Determinístico (SQL Triggers/Views) | **R3** |
| | `4.3` | **Cirurgião Normativo (Atualização via `legal_ref`)** | Híbrido (CLI + Skill `07`) | **R3** |

---

## 4. Estrutura de Diretórios no Repositório

```text
/
├── .gitignore                                # ADICIONAR: local-factory/
├── factory/
│   ├── schemas/
│   │   ├── dossier.schema.ts                 # Zod: Dossiê Atômico
│   │   ├── angle-plan.schema.ts              # Zod: Plano de Ramificação e Ângulos
│   │   └── cards.schema.ts                   # Zod: Questões, Carrosséis, Flashcards, Pílulas, Enquetes
│   ├── scripts/
│   │   ├── mrp.ts                            # npm run factory:mrp -- --node <node_id>
│   │   ├── ingest.ts                         # npm run factory:ingest -- --pdf <path> --pages <a-b> --node <node_id>
│   │   ├── validate.ts                       # npm run factory:validate -- --node <node_id>
│   │   ├── push.ts                           # npm run factory:push -- --node <node_id>
│   │   └── lib/
│   │       ├── supabase-admin.ts             # Client com SUPABASE_SERVICE_ROLE_KEY (.env.local)
│   │       ├── pdf-sanitizer.ts              # Regex flexível (layout p.1-100 e p.101+, PII, anotações)
│   │       └── domain-rules.ts               # Regras bloqueantes + alertas amarelos (qa_flags)
│   └── skills/
│       ├── 01-extrator-dossie.md             # Release 1
│       ├── 02-arquiteto-angulos.md           # Release 1
│       ├── 03-fabrica-questoes.md            # Release 1
│       ├── 04-fabrica-retencao.md            # Release 1
│       ├── 05-revisor-adversarial.md         # Release 2 (esboço pronto)
│       ├── 06-motivacional-e-reais.md        # Release 2 (esboço pronto)
│       └── 07-cirurgiao-normativo.md         # Release 3 (esboço pronto)
└── local-factory/                            # IGNORADO NO GIT
    ├── sources/                              # PDFs brutos das apostilas
    └── workspaces/
        └── <node_id>/
            ├── 00-order.json                 # Saída de factory:mrp
            ├── 01-sanitized/
            │   ├── block-01.md               # Texto limpo (máx. 25 págs úteis por bloco)
            │   └── visual-pages/             # PNGs apenas de páginas com tabelas/diagramas
            ├── 02-dossier.json               # Saída da Skill 01 (revisado pelo operador)
            ├── 03-angles.json                # Saída da Skill 02
            ├── 04-questions.json             # Saída da Skill 03
            ├── 05-retention.json             # Saída da Skill 04
            └── 06-validation-report.json     # Saída de factory:validate
```

---

## 5. Migração SQL Aditiva (Supabase)

Criar migration `supabase/migrations/<timestamp>_content_factory_v2.sql`:

```sql
-- ============================================================================
-- MIGRATION ADITIVA: FÁBRICA DE CONTEÚDO v2 & ORQUESTRADOR MRP
-- Compatível 100% com Motor de Proficiência v2 (sem alterações destrutivas)
-- ============================================================================

-- 1. Novas colunas aditivas em public.feed_cards
ALTER TABLE public.feed_cards
  ADD COLUMN IF NOT EXISTS style TEXT CHECK (style IN (
    'papiragram', 'cebraspe', 'fgv', 'fcc', 'real_exam',
    'carousel', 'flashcard', 'pill', 'poll', 'motivational'
  )),
  ADD COLUMN IF NOT EXISTS sub_angle TEXT,
  ADD COLUMN IF NOT EXISTS legal_ref TEXT,
  ADD COLUMN IF NOT EXISTS trap_type TEXT CHECK (trap_type IN (
    'conceito_direto', 'inversao_prazo', 'troca_pode_deve',
    'excecao_como_regra', 'generalizacao_indevida', 'troca_institutos',
    'literalidade_vs_jurisprudencia', 'calculo_logico'
  )),
  ADD COLUMN IF NOT EXISTS cluster_id TEXT,
  ADD COLUMN IF NOT EXISTS software_env TEXT,
  ADD COLUMN IF NOT EXISTS counts_for_proficiency BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS dossier_id UUID,
  ADD COLUMN IF NOT EXISTS supersedes_card_id UUID REFERENCES public.feed_cards(id),
  ADD COLUMN IF NOT EXISTS qa_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS source_exam_meta JSONB,
  ADD COLUMN IF NOT EXISTS report_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS quarantine_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_feed_cards_node_sub_angle ON public.feed_cards (node_id, sub_angle);
CREATE INDEX IF NOT EXISTS idx_feed_cards_legal_ref ON public.feed_cards (legal_ref);
CREATE INDEX IF NOT EXISTS idx_feed_cards_cluster_id ON public.feed_cards (cluster_id);
CREATE INDEX IF NOT EXISTS idx_feed_cards_status_qa ON public.feed_cards (status) WHERE jsonb_array_length(qa_flags) > 0;

-- 2. Tabela de Dossiês Atômicos (Fonte da Verdade estruturada por bloco)
CREATE TABLE IF NOT EXISTS public.editorial_dossiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  node_id TEXT NOT NULL,
  block_slug TEXT NOT NULL,
  source_title TEXT NOT NULL,
  page_range TEXT,
  atomic_facts JSONB NOT NULL DEFAULT '[]'::jsonb,
  normative_conflicts JSONB NOT NULL DEFAULT '[]'::jsonb,
  divergences JSONB NOT NULL DEFAULT '[]'::jsonb,
  mnemonics JSONB NOT NULL DEFAULT '[]'::jsonb,
  jurisprudence JSONB NOT NULL DEFAULT '[]'::jsonb,
  exam_insights JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_gaps JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'outdated')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (node_id, block_slug)
);

-- 3. Tabela de Metas MRP proporcionais à densidade real do assunto (P / M / G)
CREATE TABLE IF NOT EXISTS public.editorial_mrp_targets (
  node_id TEXT PRIMARY KEY,
  density_tier TEXT NOT NULL DEFAULT 'M' CHECK (density_tier IN ('P', 'M', 'G')),
  priority TEXT NOT NULL DEFAULT 'P1' CHECK (priority IN ('P1', 'P2', 'P3')),
  target_questions INTEGER NOT NULL DEFAULT 35,
  target_carousels INTEGER NOT NULL DEFAULT 5,
  target_flashcards INTEGER NOT NULL DEFAULT 10,
  target_pills INTEGER NOT NULL DEFAULT 5,
  target_polls INTEGER NOT NULL DEFAULT 3,
  style_mix JSONB NOT NULL DEFAULT '{"papiragram": 40, "cebraspe": 25, "fgv": 20, "fcc": 15}'::jsonb,
  difficulty_mix JSONB NOT NULL DEFAULT '{"N1": 60, "N2": 30, "N3": 10}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. RPC: Calcula Ordem de Produção MRP + lista de sub_angles bloqueados
CREATE OR REPLACE FUNCTION public.get_mrp_production_order(p_node_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_target RECORD;
  v_pub_q INTEGER;
  v_pub_car INTEGER;
  v_pub_fc INTEGER;
  v_pub_pill INTEGER;
  v_pub_poll INTEGER;
  v_blocked_angles JSONB;
BEGIN
  SELECT * INTO v_target FROM public.editorial_mrp_targets WHERE node_id = p_node_id;
  IF NOT FOUND THEN
    v_target := ROW(
      p_node_id, 'M', 'P1', 35, 5, 10, 5, 3,
      '{"papiragram": 40, "cebraspe": 25, "fgv": 20, "fcc": 15}'::jsonb,
      '{"N1": 60, "N2": 30, "N3": 10}'::jsonb, now()
    );
  END IF;

  SELECT
    COUNT(*) FILTER (WHERE style IN ('papiragram','cebraspe','fgv','fcc','real_exam')),
    COUNT(*) FILTER (WHERE style = 'carousel'),
    COUNT(*) FILTER (WHERE style = 'flashcard'),
    COUNT(*) FILTER (WHERE style = 'pill'),
    COUNT(*) FILTER (WHERE style = 'poll')
  INTO v_pub_q, v_pub_car, v_pub_fc, v_pub_pill, v_pub_poll
  FROM public.feed_cards
  WHERE node_id = p_node_id AND status = 'published';

  SELECT COALESCE(jsonb_agg(DISTINCT sub_angle), '[]'::jsonb)
  INTO v_blocked_angles
  FROM public.feed_cards
  WHERE node_id = p_node_id
    AND status IN ('published', 'draft')
    AND sub_angle IS NOT NULL;

  RETURN jsonb_build_object(
    'node_id', p_node_id,
    'density_tier', v_target.density_tier,
    'priority', v_target.priority,
    'targets', jsonb_build_object(
      'questions', v_target.target_questions,
      'carousels', v_target.target_carousels,
      'flashcards', v_target.target_flashcards,
      'pills', v_target.target_pills,
      'polls', v_target.target_polls
    ),
    'published', jsonb_build_object(
      'questions', v_pub_q,
      'carousels', v_pub_car,
      'flashcards', v_pub_fc,
      'pills', v_pub_pill,
      'polls', v_pub_poll
    ),
    'gaps', jsonb_build_object(
      'questions', GREATEST(v_target.target_questions - v_pub_q, 0),
      'carousels', GREATEST(v_target.target_carousels - v_pub_car, 0),
      'flashcards', GREATEST(v_target.target_flashcards - v_pub_fc, 0),
      'pills', GREATEST(v_target.target_pills - v_pub_pill, 0),
      'polls', GREATEST(v_target.target_polls - v_pub_poll, 0)
    ),
    'style_mix', v_target.style_mix,
    'difficulty_mix', v_target.difficulty_mix,
    'blocked_sub_angles', v_blocked_angles
  );
END;
$$;

-- 5. RPC: Arquivamento seguro de cards legados (preserva histórico do aluno)
CREATE OR REPLACE FUNCTION public.archive_legacy_node_cards(p_node_id TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE public.feed_cards
  SET status = 'archived'
  WHERE node_id = p_node_id
    AND status = 'published'
    AND dossier_id IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;
```

### Política de Densidade do MRP (`density_tier`)

* **`P` (Micro-assunto, até 8 páginas úteis):** `15–20` questões · `2–3` carrosséis · `6` flashcards · `3` pílulas · `2` enquetes. *(Sempre que possível, agrupar micro-temas vizinhos no mesmo `node_id` para sustentar a régua de `Perito`.)*
* **`M` (Assunto padrão, 9–30 páginas úteis):** `35` questões · `5–7` carrosséis · `10` flashcards · `5` pílulas · `3` enquetes.
* **`G` (Leis extensas > 30 páginas — ex.: Lei 8.112 [96 págs] e Lei 14.133 [144 págs]):** **obrigatório** subdividir em múltiplos `node_id` temáticos na árvore (ex.: `adm-8112-provimento`, `adm-8112-direitos`, `adm-8112-disciplinar`), aplicando a meta `M` em cada sub-nó.

---

## 6. Contratos de Dados (Schemas Zod em `/factory/schemas/`)

### 6.1 `dossier.schema.ts`
* `node_id`: `string`
* `block_slug`: `string` (ex.: `conceito-estado-adm`)
* `source_title`: `string`
* `page_range`: `string` (ex.: `4-7`)
* `atomic_facts`: array de `{ id, topic, rule, exceptions: string[], deadlines: string[], legal_ref: string | null, is_divergent: boolean }`
* `normative_conflicts`: array de `{ legal_ref, literal_text, status: 'superado_constitucionalmente' | 'tacitamente_revogado' | 'atualizado_por_decreto', current_exam_rule }`
* `divergences`: array de `{ topic, positions: Array<{ author_or_court: string, thesis: string }> }`
* `mnemonics`: array de `{ acronym, meaning, applies_to }`
* `jurisprudence`: array de `{ ref, summary, binding: boolean }`
* `exam_insights`: array de `{ banca_ref?: string, point_tested: string }` *(referência de cobrança; nunca gera badge `real_exam`)*
* `missing_gaps`: `string[]` *(lacunas do edital não cobertas pela apostila)*

### 6.2 `cards.schema.ts`
União discriminada por `style`:
* **Questões (`papiragram` | `cebraspe` | `fgv` | `fcc` | `real_exam`):**
  * `node_id`, `sub_angle`, `cluster_id`, `style`, `difficulty` (`1 | 2 | 3`), `question_format` (`'ce' | 'multiple_choice'`), `counts_for_proficiency: true`.
  * `statement`: `string` (enunciado original).
  * `options`: array de `{ key: 'C'|'E'|'A'|'B'|'C'|'D'|'E', text: string }`.
  * `correct_option`: `string`.
  * `commentary`: `{ verdict: string, legal_anchor: string, trap_alert: string, distractors_note?: string }`, renderizado em blocos escaneáveis. O macete fica em `content_payload.ponto_chave`.
  * `content_payload.normative_basis`: campo opcional ou `null`, com `{ kind, ref, excerpt }`. Use `constituicao`, `lei`, `sumula`, `jurisprudencia` ou `normativo` em `kind`. Exiba somente no feedback após a resposta, entre o comentário e o macete.
  * `legal_ref`: `string | null`, `trap_type`: enum validado, `software_env`: `string | null`, `scratchpad_math`: `string | null` (obrigatório para RLM/Exatas), `source_exam_meta`: obrigatório apenas se `style === 'real_exam'` (`{ banca, ano, orgao, cargo }`).
* **Carrossel (`carousel`):**
  * `node_id`, `sub_angle`, `cluster_id`, `style: 'carousel'`, `counts_for_proficiency: false`.
  * `title`: `string` (≤ 60 chars).
  * `slides`: array com **8 a 10 itens** (`min(8).max(10)`): `{ index, slide_type: 'hook' | 'rule' | 'exception' | 'comparison' | 'example_real' | 'example_light' | 'mnemonic' | 'summary' | 'micro_check', headline, body, highlight_box?: string }`.
  * `micro_check`: obrigatório no último slide (`{ question, correct_option: 'C' | 'E', feedback_short }`).
* **Flashcard (`flashcard`):** `front` (≤ 12 palavras), `back` (≤ 220 chars), `timer_seconds: 10`, `counts_for_proficiency: false`.
* **Pílula (`pill`):** `copy` (≤ 240 chars), `counts_for_proficiency: false`.
* **Enquete (`poll`):** `question`, `options` (2–3 itens), `correct_index`, `post_vote_note` (≤ 200 chars), `counts_for_proficiency: false`.

---

## 7. Especificação dos Scripts CLI Locais (`/factory/scripts/`)

Registrar no `package.json`:
```json
{
  "scripts": {
    "factory:mrp": "tsx factory/scripts/mrp.ts",
    "factory:ingest": "tsx factory/scripts/ingest.ts",
    "factory:validate": "tsx factory/scripts/validate.ts",
    "factory:push": "tsx factory/scripts/push.ts"
  }
}
```

### 7.1 `mrp.ts` (`npm run factory:mrp -- --node <node_id>`)
1. Conecta ao Supabase usando `SUPABASE_SERVICE_ROLE_KEY` (`.env.local`).
2. Executa `rpc('get_mrp_production_order', { p_node_id })`.
3. Cria `/local-factory/workspaces/<node_id>/00-order.json` e imprime no terminal o saldo atual, as lacunas por formato/estilo/nível e a quantidade de `blocked_sub_angles`.

### 7.2 `ingest.ts` (`npm run factory:ingest -- --pdf <caminho> --pages <inicio-fim> --node <node_id>`)
1. Lê o PDF local via `pdfjs-dist` no intervalo `--pages`.
2. **Descarte automático de ruído:** ignora qualquer página contendo `ESPAÇO PARA ANOTAÇÕES` ou que reste com menos de `150` caracteres úteis após sanitização.
3. **Sanitização flexível (cobre mudança de layout da página 101+ do *Caderno do Aprovado*):**
   * Remove em qualquer posição (topo ou rodapé) linhas contendo `CADERNO DO APROVADO: Material protegido`, `O compartilhamento sujeitará`, `Uso exclusivo de` e qualquer endereço de e-mail (`[\w.-]+@[\w.-]+\.\w+`).
   * Remove marcadores de paginação em ambos os formatos (`^\d+\s*/\s*\d+$`).
4. **Sub-janelas automáticas:** divide a saída em arquivos `block-01.md`, `block-02.md`... com no máximo **25 páginas úteis** por arquivo.
5. **Exportação Multimodal Seletiva:** se a página contiver imagens embutidas (diagramas/mapas mentais) ou múltiplos blocos de texto sugerindo tabela comparativa, renderiza **apenas essa página** em PNG dentro de `01-sanitized/visual-pages/page-XX.png` e insere o marcador `[VISUAL_PAGE: visual-pages/page-XX.png]` no Markdown.

### 7.3 `validate.ts` (`npm run factory:validate -- --node <node_id>`)
Executa validação Zod + regras de domínio e gera `06-validation-report.json`:

* **Erros Bloqueantes (impedem `factory:push`):**
  1. Falha de schema Zod ou ausência de `node_id`, `sub_angle`, `cluster_id`.
  2. `style === 'papiragram'` vinculado a fato com `is_divergent === true` no Dossiê.
  3. Questão cobrando literalidade listada em `normative_conflicts` como `superado_constitucionalmente` sem explicitar o conflito no enunciado.
  4. Questão `fgv`, `fcc` ou `cebraspe` em ponto `is_divergent === true` sem âncora declarada no enunciado (*"Segundo o STF..."*, *"Para Di Pietro..."*, *"Nos termos da Lei nº..."*).
  5. Carrossel com `< 8` ou `> 10` slides, sem `micro_check` no último slide, ou com mais de `2` slides do tipo `example_light`.
  6. Questão de Informática sem `software_env` preenchido ou sem citar o software/versão no enunciado.
  7. Questão de RLM/Exatas sem `scratchpad_math` preenchido ou com delimitadores KaTeX (`$` / `$$`) desbalanceados.
  8. `style === 'real_exam'` sem `source_exam_meta` completo (`banca`, `ano`, `orgao`).
  9. Base normativa preenchida com formato inválido, referência vazia ou acima de 90 caracteres, trecho fora de 20 a 500 caracteres, placeholders ou negrito desbalanceado, colado em letras ou números ou fora da faixa de 2 a 6 palavras destacadas.
  10. `sub_angle` duplicado no lote ou presente em `blocked_sub_angles` do `00-order.json`.
* **Alertas Amarelos (`qa_flags` — permitem `push`, destacados no topo do Studio):**
  1. Proporção de gabarito `Certo` vs. `Errado` fora da faixa `40%–60%` no lote.
  2. Slide de carrossel com corpo acima de `240` caracteres.
  3. Flashcard com frente `> 14` palavras ou Pílula `> 240` caracteres.
  4. Card derivado de tópico que possua `normative_conflicts` no Dossiê (exige conferência humana rápida).

### 7.4 `push.ts` (`npm run factory:push -- --node <node_id>`)
1. Lê `06-validation-report.json`; aborta imediatamente se `blocking_errors.length > 0`.
2. Faz `upsert` de `02-dossier.json` em `editorial_dossiers` (retornando `dossier_id`).
3. Faz `upsert` idempotente de todos os cards de `04-questions.json` e `05-retention.json` em `feed_cards` com `status = 'draft'`, `dossier_id` e `qa_flags` populados.

---

## 8. Especificação das Skills Nativas (`/factory/skills/`)

### 8.1 `01-extrator-dossie.md` (Submotores 1.2 e 1.3)
* **Entradas:** `01-sanitized/block-XX.md` + imagens referenciadas em `[VISUAL_PAGE: ...]`.
* **Instruções Obrigatórias:**
  * Usar **exclusivamente** o material entregue como fonte factual. Nunca inventar regras externas; se faltar base para algum ponto do edital, registrar em `missing_gaps[]`.
  * Ler visualmente toda página marcada com `[VISUAL_PAGE]` para preservar colunas de tabelas comparativas sem inverter regras.
  * Identificar e preencher `normative_conflicts[]` sempre que o texto literal da lei estiver superado (ex.: art. 20/21 da Lei 8.112 prevendo 24 meses/2 anos vs. EC 19/98 fixando 3 anos).
  * Separar divergências doutrinárias/jurisprudenciais em `divergences[]` marcando `is_divergent: true` no fato correspondente.
  * Extrair todos os mnemônicos (`LIMPE`, `COFIFORMOB`, `PATI`, `PAN-R4`, `RAPID` etc.) em `mnemonics[]` e súmulas/temas em `jurisprudence[]`.
  * Registrar menções de questões da apostila apenas em `exam_insights[]` (nunca como questão real pronta).
* **Saída:** `02-dossier.json` válido pelo `dossier.schema.ts`.

### 8.2 `02-arquiteto-angulos.md` (Submotor 1.4)
* **Entradas:** `00-order.json` + `02-dossier.json` (aprovado pelo operador).
* **Instruções Obrigatórias:**
  * Nunca reutilizar nenhum `sub_angle` listado em `blocked_sub_angles`.
  * Explodir cada fato atômico em ângulos distintos de cobrança (regra geral, exceção, prazo, contraste entre institutos, caso concreto), evitando paráfrases da mesma frase.
  * Atribuir um `cluster_id` comum para conectar questões, carrosséis e flashcards do mesmo subtema (habilitando remediação futura no feed).
  * Respeitar a curva de dificuldade (`60% N1 / 30% N2 / 10% N3`) e o mix de estilos do `00-order.json`.
  * **Regra de agrupamento de Carrosséis:** agrupar 2 a 3 regras irmãs ou tabelas comparativas no mesmo carrossel (nunca alocar um carrossel inteiro para uma regra isolada de 2 linhas).
* **Saída:** `03-angles.json`.

### 8.3 `03-fabrica-questoes.md` (Submotores 2.1a–d, 2.2 e 2.3)
* **Entradas:** `02-dossier.json`, `03-angles.json` e o bloco sanitizado do tópico para conferir citações literais.
* **Regra de Originalidade:** 100% fidelidade factual ao Dossiê, com redação 100% original (proibido copiar frases literais da apostila).
* **Matriz Estilo × Dificuldade (eixos independentes):**
  * `papiragram` (**4–6s**): 1–2 linhas secas, direto ao ponto, foco em reflexo e fixação. **Proibido** em `is_divergent: true`. Pode ser `N1`, `N2` ou `N3` (ex.: `N3` cobra exceção sutil em 2 linhas).
  * `cebraspe`: assertiva Certo/Errado focada em inversão sutil, exceção como regra ou jurisprudência. Manter equilíbrio próximo de `50% C / 50% E` no lote.
  * `fgv`: micro-caso prático situacional (3–4 linhas) contextualizado no serviço público ou cotidiano.
  * `fcc`: literalidade normativa técnica e distinção precisa entre institutos.
* **Regras Específicas por Disciplina:**
  * *Direito:* em pontos `is_divergent: true`, declarar obrigatoriamente a âncora no enunciado (*"Segundo o STF..."*, *"Para Maria Sylvia Di Pietro..."*, *"Nos termos da Lei nº 9.784/99..."*).
  * *Português:* micro-textos de até 4 linhas no próprio enunciado (leitura < 25s).
  * *RLM/Exatas:* resolver passo a passo em `scratchpad_math` antes de definir `correct_option`; usar sintaxe KaTeX leve (`$...$`).
  * *Informática:* abrir o enunciado declarando o ambiente (*"No Microsoft Excel 365..."*, *"No Windows 11..."*) e preencher `software_env`.
* **Comentário didático:** use `verdict` para a regra, `legal_anchor` para o raciocínio com a referência ou exemplo, `trap_alert` para a pegadinha e `distractors_note` para os erros das alternativas na múltipla escolha. Organize em blocos e bullets, com espaço para resolver questões complexas. Feche com o macete.
* **Comprovação documental:** preencha `normative_basis` somente quando puder conferir a redação literal no material ingerido. Se houver apenas paráfrase, cite a referência no comentário e omita a transcrição. Omita também em tópicos sem texto normativo aplicável.
* **Recorte:** use `[...]` nas supressões, preserve a redação da fonte e recorte somente o trecho decisivo. Mire 1 a 5 linhas e até 480 caracteres, com `**...**` nas 2 a 6 palavras decisivas.
* **Saída:** `04-questions.json`.

### 8.4 `04-fabrica-retencao.md` (Submotores 3.1, 3.2 e 3.3)
* **Entradas:** `02-dossier.json` + `03-angles.json`.
* **Carrosséis (`8 a 10 slides`, renderização nativa HTML/CSS):**
  * Slide 1 (`hook`): pergunta-gancho ou contraste curto (≤ 60 chars).
  * Slides 2–5 (`rule`, `comparison`, `exception`): regras agrupadas e exceção clássica (1 ideia por tela, ≤ 200 chars).
  * Slides 6–7 (`example_real`, `example_light`): 1 exemplo prático do serviço público + no máximo 1–2 slides de exemplo leve/bem-humorado (**blindagem jurídica obrigatória:** o humor fica na situação, mas a consequência jurídica deve ser 100% exata).
  * Slide 8–9 (`mnemonic`, `summary`): macete do Dossiê e resumo de bolso.
  * Último Slide (`micro_check`): pergunta rápida de 1 clique (Certo/Errado) com `counts_for_proficiency: false`.
* **Flashcards (10s):** frente ≤ 12 palavras + verso cirúrgico (≤ 220 chars).
* **Pílulas (Tweets):** contraste direto (*"Não confunda X com Y"*) em até 240 caracteres.
* **Enquetes:** pergunta rápida de diagnóstico (2–3 opções) + micro-justificativa pós-voto (≤ 200 chars) com `counts_for_proficiency: false`.
* **Saída:** `05-retention.json`.

---

## 9. Evolução do Studio Editorial e Frontend do App (Vercel)

### 9.1 Studio Editorial (Web)
1. **Aba MRP Editorial:** lista todos os `node_id` com `density_tier` (`P`/`M`/`G`), barras de progresso (`publicados / meta` por formato) e botão **"Copiar comando local"** (`npm run factory:mrp -- --node <node_id>`).
2. **Fila de Revisão com Risk-Based QA:**
   * **Topo da fila (Revisão Obrigatória):** cards com `qa_flags.length > 0` exibem badges amarelos detalhando o alerta.
   * **Lote Limpo (`qa_flags = []`):** botão **"Aprovar Lote Limpo em 1 Clique"** após conferência amostral (15–20%).
   * **Botão "Arquivar Legado do Assunto":** habilitado apenas após o `node_id` atingir o mínimo de novos cards publicados; chama `archive_legacy_node_cards(node_id)` com modal de confirmação.

### 9.2 App do Aluno (Frontend)
1. **Renderizador Nativo de Carrosséis (8–10 slides):** componente HTML/CSS leve com swipe horizontal, barra de progresso de slides, caixas de destaque para mnemônicos e interação de 1 clique no último slide (`micro_check`) isolada do Motor de Proficiência.
2. **Renderização KaTeX Leve:** suporte a fórmulas matemáticas/lógicas em enunciados e comentários de RLM.
3. **Ritmo do Feed (Meta ~1h/dia):** intercalar 1 carrossel a cada 5–6 questões objetivas e evitar entregar dois cards consecutivos com o mesmo `cluster_id` ou `sub_angle`.

---

## 10. Roadmap de Implementação (Checklist para o Antigravity)

### Release 1 — Fábrica MVP (Executar Agora)
- [ ] Atualizar `.gitignore` com `local-factory/` e criar estrutura `/factory/`.
- [ ] Criar e aplicar migration SQL aditiva (`content_factory_v2.sql`) preservando integralmente o Motor de Proficiência v2.
- [ ] Implementar schemas Zod em `/factory/schemas/`.
- [ ] Implementar os 4 scripts CLI (`mrp.ts`, `ingest.ts`, `validate.ts`, `push.ts`) + sanitizador flexível de PDF e regras de domínio.
- [ ] Criar os 4 arquivos de skill da Release 1 em `/factory/skills/`.
- [ ] Atualizar o Studio Editorial (aba MRP, badges `qa_flags`, aprovação em 1 clique e arquivamento seguro do legado) e o renderizador nativo de Carrosséis/KaTeX no App.
- [ ] Rodar teste ponta a ponta no primeiro bloco de Direito Administrativo (*Conceito de Direito Administrativo e Administração Pública*, págs. 4–7).

### Release 2 — Qualidade em Escala (Pós-MVP)
- [ ] Implementar `1.1 Mapeador Automático de Sumário` para fatiar PDFs únicos de 500+ páginas automaticamente.
- [ ] Ativar `2.4 Revisor Adversarial ("Resolvedor Cego")` para questões `N2`, `N3` e Múltipla Escolha.
- [ ] Ativar `2.1e Curador de Questões Reais`, `3.4 Gerador Motivacional por Carreira` e `3.5 Vinculador de Remediação` no algoritmo do feed.

### Release 3 — Operação Autônoma (Com Base Ativa de Alunos)
- [ ] Ativar `4.2 Sentinelas de Produção`: quarentena automática ao atingir 3 reportes distintos (ou 1 reporte de lei desatualizada) e view de recalibração empírica de dificuldade (`N1`/`N2`/`N3`) após 50+ respostas.
- [ ] Ativar `4.3 Cirurgião Normativo`: busca em lote por `legal_ref` para arquivar (`archived_outdated`) e regenerar versões atualizadas com `supersedes_card_id`.
