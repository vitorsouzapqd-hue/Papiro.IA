# Papiragram — Monetização, Modelo de Acesso e Paywall

Este documento define as regras de negócio do plano **Grátis** vs. **Papiragram Pro**, a estrutura de preços, os gatilhos de conversão e a copy oficial do modal de Paywall.

---

## 1. Modelo de Negócio: Freemium com Teto Diário

* **Por que Freemium (e não Trial de 7 dias):** No mercado brasileiro de concursos, exigir cartão no cadastro derruba a entrada, e trial seco faz o usuário sumir no 8º dia, matando o compartilhamento orgânico nos Stories.
* **Regra de ouro:** No **Grátis** o usuário pega o hábito, ganha XP, desbloqueia medalhas e compartilha nos Stories (aquisição gratuita). No **Pro** ele destrava volume ilimitado e controle cirúrgico.
* **Regra inegociável:** Nunca sequestrar XP, ofensivas, conquistas ou histórico do usuário ao bater no limite diário ou cancelar o Pro.

---

## 2. Preços Fixos (Sem Turma Fundadora)

Não há desconto promocional de lançamento nem plano vitalício. Preço único desde o dia 1 comunica produto sério e evita passivo futuro.

| Plano | Preço | Equivalente mensal | Destaque na UI |
| :--- | :--- | :--- | :--- |
| **Anual (Pré-selecionado)** | **R$ 199,90 / ano** | **R$ 16,66 / mês** | Selo `2 MESES GRÁTIS` (economia de R$ 38,90 vs. 12× mensal) |
| **Mensal** | **R$ 19,90 / mês** | R$ 19,90 / mês | `Cancele quando quiser` |

* **Nota operacional (Gateways):** Em ticket de R$ 19,90, evitar plataformas com taxa fixa alta + percentual (comem >20% da margem). Priorizar **Asaas** ou **Mercado Pago** via webhook no backend, oferecendo **Pix à vista** e **cartão parcelado** no anual.

---

## 3. Matriz de Recursos (Grátis vs. Pro)

| Recurso | Plano Grátis | Papiragram Pro |
| :--- | :--- | :--- |
| **Feed de questões e Revisões Rápidas** | **15 cards / dia** | **Ilimitado** |
| **Filtro por Banca (CEBRASPE, FGV, FCC)** | Feed geral / misto | **Filtro livre por banca** |
| **Filtro por Matéria, Assunto e Nível (N3)** | Bloqueado | **Liberado** |
| **Virada de Chave (Fila dedicada de erros)** | Só quando cai no feed | **Fila dedicada só de erros** |
| **Caderno Cirúrgico (Cards salvos)** | Limite básico (ex.: 10 cards) | **Ilimitado + modo revisão** |
| **XP, Ofensiva, Conquistas e Stories 9:16** | **Liberado** | **Liberado** |

---

## 4. Gatilhos Contextuais do Paywall

O Paywall aparece **dentro do uso**, no momento exato em que o limite trava o embalo do usuário:

1. **Teto do Card 15 (Gatilho principal):** O usuário completou os 15 cards gratuitos do dia.
2. **Filtro travado:** Usuário tenta filtrar por banca, matéria específica ou nível N3.
3. **Virada de Chave:** Usuário tenta abrir a fila dedicada de questões erradas.
4. **Caderno Cirúrgico:** Usuário tenta salvar além do limite gratuito ou iniciar revisão dedicada dos salvos.

---

## 5. Copy Oficial e Estrutura do Modal de Paywall

* **Visual:** Bottom sheet / modal branco limpo estilo Instagram (com suporte a Dark Mode via tokens nativos), sem cronômetros falsos, sem ícones de check (`✓`) e com o plano **Anual** pré-selecionado.
* **Cabeçalho:** Logotipo `Papiragram` + subtítulo `Dopamina que aprova.` + botão fechar (`×`).

### Variação de Headline por Gatilho
* **No limite do Card 15 (provocativo na ferida):**
  * **Título:** `15 cards feitos. Vai voltar pro Reels agora?`
  * **Subtítulo:** `Você já sabe o que acontece se fechar aqui e abrir o Instagram. Libere o Pro e transforme o resto dos seus tempos mortos em questão resolvida.`
* **Em Filtros / Virada de Chave / Caderno Cirúrgico:**
  * **Título:** `Chega de queimar tempo morto no Instagram.`
  * **Subtítulo:** `Destrave o Papiragram Pro e use cada 5 minutos livres do seu dia para revisar exatamente o que cai na sua prova.`

### Os 4 Blocos de Benefício (ícones limpos em linha)
1. **Feed sem trava no card 15** — Role quantas questões quiser na fila, no almoço ou antes de dormir.
2. **Filtro livre por banca e matéria** — Foque direto em CEBRASPE, FGV, FCC ou nas matérias do seu edital.
3. **Virada de Chave (Fila de erros)** — O app devolve no feed exatamente o que você errou até você parar de cair na mesma pegadinha.
4. **Caderno Cirúrgico ilimitado** — Salve quantos cards quiser para bater o olho sempre que pegar o celular.

### CTA e Rodapé
* **Botão primário (`#0095F6`):** `Assinar Papiragram Pro`
* **Rodapé discreto:** `Sem fidelidade no mensal · Seu XP e conquistas são seus para sempre.`

---

## 6. Requisitos Técnicos de Controle de Acesso

* Validação de limite diário (15 cards) e permissões Pro sempre no **backend/banco** (nunca confiar apenas em estado local do navegador).
* Tabela de assinatura com `plan` (`free` | `pro`), `billing_cycle` (`monthly` | `annual`), `status` (`active` | `past_due` | `canceled`), `current_period_end` e `provider_customer_id`.
* Webhook idempotente com janela de tolerância (ex.: 3 dias) em caso de falha de renovação antes de rebaixar suavemente para `free`.