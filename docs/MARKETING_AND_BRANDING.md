# Marketing e marca do Papiragram

> Guia de aplicação da marca. As referências oficiais são [Marca e tom de voz](BRAND_AND_VOICE.md), [Público e copywriting](AUDIENCE_AND_COPY.md), [Monetização e paywall](MONETIZATION_AND_PAYWALL.md) e [Crescimento e distribuição](GROWTH_AND_DISTRIBUTION.md). Em caso de divergência, siga esses documentos.

## Identidade verbal

| Elemento | Diretriz |
|---|---|
| Nome | Papiragram |
| Slogan oficial | **Dopamina que aprova.** |
| Assinatura padrão | Papiragram · Dopamina que aprova. |
| Proposta central | Transformar o hábito de rolar o feed em estudo ativo gamificado para concursos públicos. |

## Tom de voz

Escreva de forma direta, pragmática e bem-humorada, com humor adulto. Prefira situações reais de prova e de estudo a clichês motivacionais.

Use o vocabulário de quem estuda para concurso, como FGV, CEBRASPE, FCC, gabarito e posse. Mantenha o rigor de banca nos enunciados e nos comentários de gabarito.

## Uso do slogan

- Abaixo do logotipo nas telas de entrada, no primeiro passo da configuração, na abertura do app e no rodapé de Perfil e configurações. Use a mesma composição em uma tela Sobre, quando houver.
- No rodapé dos cards 9:16 de conquistas, use o logotipo estilizado com `Dopamina que aprova.` na linha de baixo. Nos cards de subida de nível e progresso, use `PAPIRAGRAM • Dopamina que aprova.` na linha de baixo. No feed, o slogan acompanha o logotipo no rodapé da imagem exportada.
- Encerre as legendas dos Stories de conquistas, nível e progresso com `PAPIRAGRAM • Dopamina que aprova.` Nas demais legendas de imagem, use a assinatura padrão. Preserve a grafia e o ponto final do slogan em SEO, PWA e divulgação.
- Use o logotipo com o slogan abaixo na prévia de compartilhamento de questões. Os links do app e dos desafios usam a imagem social de 1200 × 630 em `assets/brand/papiragram-social.png`.
- Evite o slogan em barras compactas de navegação e onde ele comprometer o respiro do logotipo ou a leitura do conteúdo.

O código consome os tokens de [core/brand.js](../core/brand.js). Os metadados e o texto da abertura também estão no HTML e nos manifests para leitura direta, com verificação de consistência nos testes de publicação.

## Diretrizes visuais

- Adote a estética nativa e limpa de iOS, Instagram e Apple Fitness, com superfícies contínuas e divisores sutis.
- Use os tokens do design system nos temas claro e escuro. Abaixo do logotipo, use 13 px, peso médio, espaçamento entre letras ligeiramente reduzido e `--ig-text-muted`.
- Use medalhas 3D com molduras progressivas de Bronze a Obsidiana. Evite caixas empilhadas e proíba o uso de `✓` genérico como selo ou elemento decorativo.

Consulte o [padrão visual do Papiragram](../design-system/PADRAO-PAPIRAGRAM.md).
