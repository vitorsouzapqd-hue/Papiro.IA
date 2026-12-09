# Padrão de Baterias Cronometradas (`HTML`)

Existem **2 níveis de bateria**. Se o usuário não especificar quantidade ou nível, perguntar rapidamente antes de gerar.

## Nível A — Treino rápido (Certo / Errado para reflexo)
- Molde: `metodologia/bateria-papum-template.html`.
- Questões **Certo / Errado** curtas e diretas (1 afirmação por tela) para automatizar regras e regências.
- **Regra anti-frase rasa:** proibido criar afirmação óbvia de dicionário que qualquer leigo acerta sem estudar. Tanto nas questões **Certas** quanto nas **Erradas**, testar o detalhe real que cai na prova (condição, exceção, prazo, competência, regência ou troca traiçoeira de palavra).
- Cada questão traz explicação curta + **Macete** logo após a resposta.

## Nível B — Nível banca (FGV / Cebraspe / FCC)
- Molde: `metodologia/bateria-nota9-template.html` + consultar `metodologia/perfil-bancas.md` para calibração de pegadinhas e distratores.
- Mistura **Múltipla Escolha (A–E)** com casos práticos ("historinhas") / lacunas múltiplas e afirmativas estilo **Cebraspe**.
- **Distratores plausíveis:** proibido colocar alternativa absurda que se elimina sem saber a matéria; toda opção errada precisa parecer verossímil para quem estudou pela metade.
- Cada resposta traz **explicação passo a passo** (`whySteps`, justificando cada alternativa ou etapa) + **Macete da banca** (`tip`).

*(Quando misturar os dois níveis no mesmo caderno, categorizar como **Revisão completa**).*

## Baterias Intensivas em Escopo Pequeno (poucos artigos ou regras)
Quando o aluno pedir muitas questões (ex.: 30 ou 50) sobre poucos artigos ou um subtópico específico onde está errando, **não repetir a mesma frase**. Variar a cobrança cruzando os **5 ângulos**:
1. **Literalidade e troca cirúrgica:** altera prazo, quórum, palavra absoluta (*apenas, sempre, vedado*), *poderá* por *deverá* ou quem tem competência.
2. **Historinha prática:** cria caso concreto com personagens (delegado, servidor, cidadão, empresa) para aplicar a regra.
3. **Fronteira com a regra vizinha:** mistura o ponto errado com a exceção ou com regra parecida de outro artigo/lei para forçar discriminação fina.
4. **Efeito do descumprimento:** cobra a consequência prática de violar a regra (anulação, mera irregularidade, convalidação, nulidade absoluta/relativa).
5. **Inversão de comando:** cobra de forma direta, depois em comando negativo (*"exceto"*, *"incorreta"*) e combinando duas condições na mesma assertiva.
- *Limite de honestidade:* se o escopo for tão estreito que não sustente a quantidade pedida sem repetição (ex.: 1 único inciso simples para 50Q), avisar o aluno e propor completar com artigos vizinhos ou jurisprudência ligada ao tema.

---

## Regras Fixas das Duas Baterias
1. **Zero dica de tema** visível durante a prova (não exibir rótulo de categoria antes de responder).
2. **Cronômetro com Pausar/Retomar (`P`) + Modos `Treino | Prova` + Chute (`0`):**
   - Topo: relógio (`00:00`), seletor **Treino | Prova**, botão **Pausar/Retomar**, botão **Embaralhar** e botão **← Início** (`../../../index.html`).
   - Abaixo das opções: botão **Estou na dúvida / chutei (`0`)**; acertos marcados como chute contam no placar bruto, mas reduzem o Domínio Real e entram no Caderno de Erros.
3. **Motor compartilhado, Histórico e Caderno de Erros (`localStorage`):** carregar `../../../core/estudos-runtime.js` e `../../../core/bateria-engine.js`, chamando `window.mhInitBateria({ title, shuffleOnStart, bank: BANK })`. O motor já integra `mhEstudosSaveResult(...)`, `mhEstudosSaveSummary(...)` e `mhEstudosRecordIssue(...)`.
4. **Painel de Estatísticas** no resultado final (sem `nested-cards` — usar `bg-[var(--background)]` sem borda interna):
   - **4 KPIs:** **Domínio real %** (sem chutes), Tempo total + média/questão + Delta vs. tentativa anterior, Maior sequência, Velocidade;
   - **Ritmo de resposta:** Seguros vs. Chutes vs. Erros;
   - **Raio-X por subtópico / regra:** `cat` deve ser **SEMPRE** o subtópico/regra real da matéria, nunca o nível/formato (`Nível banca`, `Nota 9`, `Treino rápido`, `Pá-Pum`).
5. **Qualidade obrigatória das dicas (`tip` — Macete / Macete da banca):**
   - **Aderência exata:** todo `tip` deve ensinar especificamente a regra ou armadilha daquela questão. É proibido usar um macete genérico (ex.: `"troque por masculino"`) em questão sobre regência específica ou reaproveitar chave de dicionário (`M.xxx`) que trate de outro artigo/assunto.
   - **Independência de ordem:** nunca citar *"questão anterior"*, *"questão acima"*, *"próxima"* ou número de questão, pois os itens são embaralhados.
   - **Foco único:** cada `tip` deve ir direto ao ponto da regra cobrada (sem misturar 2 ou 3 artigos desconexos no mesmo macete).
6. **Distribuição equilibrada de gabaritos (anti-viés):**
   - Em **Múltipla Escolha (`A–E`)**, distribuir as respostas corretas de forma uniforme entre todas as 5 letras (~20% em cada letra, nunca concentrando em `B` ou `C`), mantendo `whySteps` alinhado à letra final.
   - Em **Certo / Errado**, manter proporção equilibrada próxima de **50% Certo / 50% Errado** (aceitável entre 40% e 60%).
7. **Validação obrigatória antes de entregar (código + conteúdo):**
   - `python design-system/tools/check-design-system.py "<arquivo>"`
   - `python design-system/tools/check-bateria.py "<arquivo>"`
