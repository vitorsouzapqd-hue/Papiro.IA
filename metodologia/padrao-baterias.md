# Padrão de Baterias Cronometradas (`HTML`)

Existem **2 níveis de bateria**. Se o usuário não especificar quantidade ou nível, perguntar rapidamente antes de gerar.

## Nível A — Treino rápido (Certo / Errado para reflexo)
- Molde: `metodologia/bateria-treino-rapido-template.html`.
- Questões **Certo / Errado** curtas e diretas (1 afirmação por tela) para automatizar regras e regências.
- **Regra anti-frase rasa:** proibido criar afirmação óbvia de dicionário que qualquer leigo acerta sem estudar. Tanto nas questões **Certas** quanto nas **Erradas**, testar o detalhe real que cai na prova (condição, exceção, prazo, competência, regência ou troca traiçoeira de palavra).
- Cada questão traz explicação curta + **Macete** logo após a resposta.

## Nível B — Nível banca (FGV / Cebraspe / FCC)
- Molde: `metodologia/bateria-nivel-banca-template.html` + consultar `metodologia/perfil-bancas.md` para calibração de pegadinhas e distratores.
- Mistura **Múltipla Escolha (A–E)** com casos práticos ("historinhas") / lacunas múltiplas e afirmativas estilo **Cebraspe**.
- **Distratores plausíveis:** proibido colocar alternativa absurda que se elimina sem saber a matéria; toda opção errada precisa parecer verossímil para quem estudou pela metade.
- Cada resposta traz **explicação passo a passo** (`whySteps`, justificando cada alternativa ou etapa) + **Macete da banca** (`tip`).

*(Quando misturar os dois níveis no mesmo caderno, categorizar como **Revisão completa**).*

## Baterias Intensivas em Escopo Pequeno (poucos tópicos, regras ou artigos)
Quando o aluno pedir muitas questões (ex.: 30 ou 50) sobre um recorte pequeno onde está errando, **não repetir a mesma frase**. Variar a cobrança em **todas as matérias** (Português, Raciocínio Lógico, Informática, Administração Pública, Direito etc.) cruzando os **5 ângulos**:
1. **Troca cirúrgica na regra:** altera prazo, quórum, palavra absoluta (*apenas, sempre, vedado*), *poderá/deverá*, conectivo lógico (`e`/`ou`), preposição/regência ou parâmetro/atalho.
2. **Caso prático aplicado:** cria situação concreta (texto/diálogo em Português, situação de escritório/planilha em Informática, problema real em Lógica/Matemática ou caso com personagens em Direito/Adm) para aplicar a regra na prática.
3. **Fronteira com a regra vizinha:** mistura o ponto errado com a exceção irmã ou regra parecida (ex.: *a medida que* vs. *na medida em que*; negação do *Se... então* vs. equivalência; prazo comum vs. lei especial) para forçar discriminação fina.
4. **Efeito / consequência do erro:** cobra o que muda quando se viola ou altera a regra (mudança de sentido/erro gramatical, resultado lógico/fórmula, invalidade/convalidação ou nulidade do ato).
5. **Inversão de comando:** cobra o mesmo ponto de forma direta, em comando negativo (*"exceto"*, *"incorreta"*) e combinando duas condições na mesma assertiva.
- *Limite de honestidade:* se o escopo for tão estreito que não sustente a quantidade pedida sem repetição (ex.: 1 único inciso ou regra simples para 50Q), avisar o aluno e propor completar com tópicos vizinhos ou casos ligados ao tema.

---

## Regras Fixas das Duas Baterias
1. **Zero dica de tema** visível durante a prova (não exibir rótulo de categoria antes de responder).
2. **Cronômetro com Pausar/Retomar (`P`) + Modos `Treino | Prova` + Chute (`0`):**
   - Topo: relógio (`00:00`), seletor **Treino | Prova**, botão **Pausar/Retomar**, botão **Embaralhar** e botão **← Início** (`../../../index.html`).
   - Abaixo das opções: botão **Estou na dúvida / chutei (`0`)**; acertos marcados como chute contam no placar bruto, mas reduzem o Domínio Real e entram no Caderno de Erros.
3. **Motor compartilhado, Histórico e Caderno de Erros (`localStorage`):** carregar, nesta ordem, `../../../core/estudos-runtime.js`, `../../../core/sync-config.js`, `../../../core/sync.js` (sincronização opcional na nuvem) e `../../../core/bateria-engine.js`, chamando `window.mhInitBateria({ title, shuffleOnStart, bank: BANK })`. O motor já integra `mhEstudosSaveResult(...)`, `mhEstudosSaveSummary(...)` e `mhEstudosRecordIssue(...)`.
4. **Painel de Estatísticas** no resultado final (sem `nested-cards` — usar `bg-[var(--background)]` sem borda interna):
   - **4 KPIs:** **Domínio real %** (sem chutes), Tempo total + média/questão + Delta vs. tentativa anterior, Maior sequência, Velocidade;
   - **Ritmo de resposta:** Seguros vs. Chutes vs. Erros;
   - **Raio-X por subtópico / regra:** `cat` deve ser **SEMPRE** o subtópico/regra real da matéria, nunca o nível/formato (`Nível banca`, `Nota 9`, `Treino rápido`, `Pá-Pum`).
5. **Qualidade obrigatória das dicas (`tip` — Macete / Macete da banca):**
   - **Aderência exata:** todo `tip` deve ensinar especificamente a regra ou armadilha daquela questão. É proibido usar um macete genérico (ex.: `"troque por masculino"`) em questão sobre regência específica ou reaproveitar chave de dicionário (`M.xxx`) que trate de outro artigo/assunto.
   - **Independência de ordem:** nunca citar *"questão anterior"*, *"questão acima"*, *"próxima"* ou número de questão, pois os itens são embaralhados.
   - **Foco único:** cada `tip` deve ir direto ao ponto da regra cobrada (sem misturar 2 ou 3 artigos desconexos no mesmo macete).
6. **Distribuição equilibrada de gabaritos (anti-viés e anti-previsibilidade):**
   - Em **Múltipla Escolha (`A–E`)**, distribuir as respostas corretas entre todas as 5 letras sem concentração (evitar >30% em uma letra, mas sem cravar exatamente 20% idênticos toda vez para não ficar previsível), mantendo `whySteps` alinhado à letra final.
   - Em **Certo / Errado**, **flutuar propositalmente entre 40% e 60%** (ex.: em 20Q usar `9/11`, `11/9`, `8/12` ou `12/8`), evitando cravar sempre 50% / 50% exatos para o aluno não adivinhar o gabarito das últimas questões pelo saldo.
7. **Validação obrigatória antes de entregar (código + conteúdo):**
   - `python design-system/tools/check-design-system.py "<arquivo>"`
   - `python design-system/tools/check-bateria.py "<arquivo>"`

## Formatação escaneável (obrigatória)
Explicações (whySteps), macetes e comentários seguem metodologia/padrao-formatacao-escaneavel.md: frases curtas, uma ideia por bloco e listas com rótulo quando houver enumeração.
