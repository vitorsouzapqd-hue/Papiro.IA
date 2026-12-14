# Calibrador Editorial Contínuo

Execute este protocolo após revisar lotes no Studio para consolidar o aprendizado editorial entre lotes sem depender de chamada externa de LLM no Node.

## 1. Coletar dados e estado atual

1. Rode no terminal local (ou leia a saída fornecida pelo operador):
   - `npm run factory:editorial-digest -- --days 30 --limit 20`
   - Opcionalmente filtre por assunto ou banca quando investigar um recorte específico: `--node <UUID>`, `--style <estilo>`, `--days 90`.
2. Leia o estado atual de `factory/skills/estilo-editorial-aprendido.md`.

## 2. Diagnosticar padrões reais

1. **Taxa de aprovação direta por lote:** observe lotes com queda de aprovação direta (`approved`) ou concentração de `edited_approved` e `rejected`.
2. **Motivos frequentes:** priorize causas recorrentes (especialmente `comentario_circular`, `explicacao_rasa_distrator`, `macete_fraco`, `comentario_longo`, `tom_didatico_ia`, `distrator_obvio` e `fora_padrao_banca`).
3. **Correções Antes vs. Depois e notas (`reason_note`):** compare `comentario` e `ponto_chave` originais com a versão corrigida pelo revisor para identificar exatamente o que o revisor ajustou no tom, na clareza, nos distratores ou no macete.
4. **Exemplos Padrão ouro:** use os cards marcados com Padrão ouro para capturar o tom vencedor por banca e nível cognitivo.

## 3. Atualizar `factory/skills/estilo-editorial-aprendido.md` com poda obrigatória

1. **Promover padrões recorrentes:** transforme correções repetidas (2 ou mais ocorrências, ou falha crítica de banca/clareza) em regra clara e acionável.
2. **Atualizar exemplos Antes vs. Depois:** substitua exemplos genéricos ou já superados por pares reais e curtos extraídos do digest (mantendo anonimização e redação limpa).
3. **Respeitar o teto estrito:**
   - **Regras consolidadas:** manter estritamente entre **15 e 20 regras** (nunca ultrapassar 20; pode regras redundantes, fundindo regras próximas ou removendo as que já viraram hábito consistente com baixa ocorrência recente).
   - **Exemplos Antes vs. Depois:** manter estritamente entre **5 e 8 exemplos curtos** (nunca ultrapassar 8; substitua o exemplo menos informativo ao incluir um novo).
4. **Atualizar o cabeçalho:** registre a data atual da calibração (formato `dd/mm/aaaa`) e as contagens atuais (`X/20` regras e `Y/8` exemplos).
5. **Higiene e segurança:** aplique o [Filtro Anti-IA](../../docs/BRAND_AND_VOICE.md#6-filtro-anti-ia-fala-de-gente-vs-fala-de-robô), escreva em PT-BR escaneável, sem travessões (em-dash), e nunca copie chaves de API, dados pessoais ou trechos protegidos de `fontes/`.
