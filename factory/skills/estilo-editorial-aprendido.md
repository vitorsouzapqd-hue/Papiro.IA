# Estilo Editorial Aprendido (Caderno Vivo)

- **Última calibração:** 14/12/2026 (versão inicial consolidada)
- **Fonte:** padrões validados da Fábrica v2 e calibrados via `npm run factory:editorial-digest`
- **Teto obrigatório:** manter entre **15 e 20 regras consolidadas** (máximo absoluto: 20) e **5 a 8 exemplos curtos Antes vs. Depois** (máximo absoluto: 8). Ao calibrar, promova padrões recorrentes e pode regras redundantes ou já absorvidas.

## Regras Consolidadas (12/20)

1. **Zero abertura circular em `verdict`:** nunca comece com *"Item correto/errado pois..."*, *"A alternativa está correta..."* ou *"Conforme a legislação..."*. Entregue a resposta e a tese central já na primeira frase.
2. **Negrito cirúrgico no `verdict`:** nunca envolva a frase inteira em `**...**`. Destaque apenas 1 ou 2 termos decisivos para a leitura rápida no celular.
3. **Anti-redundância entre microblocos:** `verdict`, `legal_anchor`, `trap_alert` e `ponto_chave` devem trazer informação nova. Nunca repita a mesma frase ou regra com palavras trocadas entre esses campos.
4. **Tradução imediata de jargão técnico:** ao usar termo típico de banca (como *preclusão*, *ex tunc* ou *dilação probatória*), traduza na mesma frase ou entre parênteses o efeito prático para o aluno.
5. **Costura natural entre parágrafos:** conecte `verdict`, `legal_anchor` e `trap_alert` com transições curtas (*"Na prática..."*, *"Isso acontece porque..."*, *"O cuidado aqui é..."*) para evitar três blocos secos desconexos.
6. **Voz de mentor direto sem tom robótico:** fale como professor experiente explicando após a resolução. Evite clichês motivacionais, frases de acórdão ou fórmulas mecânicas de IA.
7. **Distratores secos e sem muleta em `distractors_note`:** em questões `fgv` e `fcc`, proíba abrir bullets com *"erra ao..."* ou *"incorreta pois..."*. Vá direto ao erro material de cada alternativa (`45–95` chars por linha).
8. **Equilíbrio de tamanho e força entre alternativas:** em múltipla escolha, mantenha extensão e nível de detalhe semelhantes entre a correta e os distratores para não entregar o gabarito pelo tamanho.
9. **Fato decisivo explícito em caso prático FGV:** inclua o detalhe fático que define a resposta. Se você retirar esse fato mentalmente e o gabarito não mudar, reescreva o caso.
10. **Macete acionável e em texto puro (`ponto_chave`):** escreva regra de bolso entre `35` e `120` caracteres que resolva uma próxima questão parecida, sem usar Markdown (`**`, `*`, `_`, `` ` ``).
11. **Base normativa estrita (`normative_basis`):** transcreva apenas redação literal conferida no material ingerido do lote, destacando somente 2 a 6 palavras decisivas. Na dúvida, cite o dispositivo no comentário e omita `normative_basis`.
12. **Escaneabilidade mobile sem travessões:** limite blocos a no máximo 2 frases e 1 ideia por bloco, use `•` ou `1.` em listas e proíba travessões (em-dash) em enunciados, comentários e macetes.

## Exemplos Curtos Antes vs. Depois (5/8)

### 1. Abertura circular vs. Tese direta (`verdict`)
- **Antes:** `Item incorreto, pois conforme o art. 37 da Constituição, a empresa estatal exploradora de atividade econômica responde de forma subjetiva.`
- **Depois:** `Estatais exploradoras de atividade econômica respondem de forma **subjetiva**, e o regresso contra o agente exige **dolo ou culpa**.`

### 2. Jargão jurídico solto vs. Tradução prática (`legal_anchor`)
- **Antes:** `O mandado de segurança não admite dilação probatória em razão da natureza sumária do rito.`
- **Depois:** `Como esse remédio protege direito líquido e certo, o rito é sumário e não admite **dilação probatória** (não cabe pedir perícia nem ouvir testemunhas no processo).`

### 3. Muleta repetida vs. Refutação específica (`distractors_note`)
- **Antes:** `• **A:** erra ao citar 180 dias.\n• **B:** erra ao admitir testemunha.`
- **Depois:** `• **A:** O prazo decadencial é de 120 dias, não de 180.\n• **B:** Não cabe ouvir testemunhas no MS; toda prova deve ser documental desde o início.`

### 4. Comentário inchado vs. Ritmo escaneável (`certo_errado`)
- **Antes:** `A assertiva apresenta equívoco relevante ao afirmar que o servidor estável pode perder o cargo por simples decisão unilateral da chefia imediata sem contraditório prévio, hipótese vedada pelo texto constitucional vigente e que demanda procedimento formal adequado.`
- **Depois:** `O servidor estável só perde o cargo por sentença transitada em julgado, processo administrativo com ampla defesa ou avaliação periódica de desempenho. Decisão unilateral da chefia sem contraditório é nula.`

### 5. Macete genérico vs. Regra de bolso (`ponto_chave`)
- **Antes:** `**Atenção:** lembre sempre dos requisitos gerais da **crase** antes de verbos.`
- **Depois:** `Antes de verbo, palavra masculina e pronome indefinido, o 'a' é só preposição: zero crase.`
