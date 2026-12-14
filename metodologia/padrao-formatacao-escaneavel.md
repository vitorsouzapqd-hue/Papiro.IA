# Padrão de formatação escaneável

Regra para **todo texto de conteúdo** do Papiro IA (mapas, baterias, explicações, carrosséis e posts do Papiragram). A pessoa lê no celular, em pé, com pressa. O texto precisa ser **escaneado**, não lido de ponta a ponta.

> Problema que originou esta regra: um card de mapa mental chegou como um bloco único de 8 linhas, misturando conceito, lista de elementos e regras. O conteúdo estava certo, mas ninguém lê isso.

## Regras obrigatórias

1. **Zero blocão.** Nenhum parágrafo com mais de 2 frases ou ~220 caracteres. Passou disso, quebre.
2. **Uma ideia por bloco.** Conceito, lista, regra e exceção ficam em blocos separados, com linha em branco entre eles.
3. **Enumeração vira lista.** Dois ou mais itens paralelos nunca ficam em texto corrido. Use uma linha por item:
   - marcadores: `• Rótulo: explicação curta`
   - passos ou regras em ordem: `1. ...`, `2. ...`
4. **Rótulo antes de dois-pontos.** Em cada item de lista, comece com o termo-chave seguido de `:` (ex.: `• FOrma: erro formal que não era essencial.`). O app põe o rótulo em negrito sozinho.
5. **Título curto de bloco.** Antes de uma lista, uma linha de chamada terminando em `:` (ex.: `Regras do conserto:`). Máximo ~70 caracteres.
6. **Termo-chave em CAIXA ALTA** (uma ou duas palavras por bloco, no máximo). O app destaca em negrito. Siglas e mnemônicos (`FO-CO`) também são destacados.
7. **Frases curtas, voz ativa, sem jargão solto.** Um número de artigo entre parênteses basta.
8. **Ordem fixa dentro do card:** frase de abertura (1 linha) → lista ou regras → exemplo → pegadinha.

## Como escrever a quebra de linha (JSON e HTML)

Os textos usam `\n` real dentro da string. Uma linha em branco (`\n\n`) separa blocos.

```text
Quando um ato nasce com um defeito pequeno, às vezes dá para consertar. O nome disso é CONVALIDAÇÃO (art. 55 da Lei 9.784/99).

Só 2 elementos aceitam conserto (guarde: FO-CO):
• FOrma: quando o erro formal não era regra essencial.
• COmpetência: quando não era exclusiva nem por assunto proibido.

Regras do conserto:
1. Não pode prejudicar a população nem terceiros.
2. Vale desde o dia em que o ato nasceu (efeito 'ex tunc', retroativo).
```

## Onde cada tela renderiza

- **Mapas (`core/mapa-engine.js`):** respeita `\n` com `whitespace-pre-line`. Para listas, prefira o campo `bullets` estruturado (`{ label, text }`).
- **Papiragram (`reels.html`):** `fmtRich()` converte `\n` em parágrafos, `•`/`-` em lista com marcadores, `1.` em lista numerada, rótulo antes de `:` em negrito e CAIXA ALTA em destaque. Aplicado aos cards de carrossel e às explicações de questões.
- **Novas telas:** usar o mesmo padrão. Nunca injetar texto com `\n` dentro de um `<p>` sem converter, porque o navegador colapsa as quebras e o bloco volta a ser um paredão.

## Checklist antes de entregar conteúdo novo

- [ ] Nenhum **parágrafo individual** (em `explanation`, `trap`, `law`, `tip`, `whySteps` ou bloco de comentário) com mais de ~220 caracteres sem quebra de linha (esse teto aplica-se a cada parágrafo isolado para manter escaneabilidade no mobile, nunca ao comentário completo da questão).
- [ ] Toda enumeração está em lista, nunca em frase corrida com `(1)...; (2)...;`.
- [ ] Itens de lista começam por rótulo seguido de `:`.
- [ ] Cada bloco tem uma única ideia e cabe numa olhada.
- [ ] Texto lido em tela de celular (390px) sem ficar com cara de parede.
