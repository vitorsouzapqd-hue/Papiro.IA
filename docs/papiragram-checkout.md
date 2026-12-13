# Checkout, acesso e funil do Papiragram

## Checkout

- Mensal de R$ 19,90 recorrente por cartão. Anual de R$ 199,90 com 12 meses de acesso e renovação manual. No anual, a pessoa escolhe Pix à vista ou cartão parcelado antes de abrir o Asaas. O valor fica no servidor e a interface não anuncia o número de parcelas. [Checkout recorrente](https://docs.asaas.com/docs/checkout-with-subscription-recurring) · [Pix](https://docs.asaas.com/docs/checkout-for-pix) · [Parcelamento por cartão](https://docs.asaas.com/docs/checkout-for-credit-card)
- `POST /api/create-checkout` valida a sessão pelo Supabase Auth, reserva o pedido sob bloqueio por conta e envia a referência interna ao gateway. Uma tentativa simultânea aguarda o pedido em curso. Reenvios da mesma oferta reutilizam o link enquanto válido. Falhas ambíguas mantêm a reserva até a expiração para evitar dois checkouts ativos.
- `POST /api/payment-webhook` compara `asaas-access-token` em tempo constante. Concilia referência, identificadores financeiros, cliente, método e valor antes de processar a cobrança numa transação. Em cartão parcelado, confere o grupo e a soma em centavos no Asaas. `CHECKOUT_PAID` informa que o checkout entrou em conciliação. O acesso depende de `PAYMENT_CONFIRMED` ou `PAYMENT_RECEIVED` conciliado. O retorno em `reels.html?checkout=return&order=…` consulta somente o pedido da própria conta. [Eventos de checkout](https://docs.asaas.com/docs/checkout-events) · [Eventos de cobrança](https://docs.asaas.com/docs/payment-events)
- Cada mês compra um período a partir do vencimento original. A tolerância da renovação ativa termina três dias após o vencimento e um reenvio não muda a data. Cancelar a renovação encerra a tolerância e preserva o período já pago. Estorno ou contestação atua no período afetado. Ao comprar o anual antes do fim de um anual em vigor, o próximo começa no fim da vigência existente.

## Variáveis por ambiente

| Variável no servidor | Sandbox | Produção autorizada |
| --- | --- | --- |
| `PAPIRAGRAM_ASAAS_MODE` | `sandbox` | `production` |
| `SUPABASE_URL` | Projeto isolado ou Supabase local | Projeto Papiragram |
| `SUPABASE_ANON_KEY` | Chave pública desse projeto | Chave pública desse projeto |
| `SUPABASE_SERVICE_ROLE_KEY` | JWT de serviço do projeto isolado | JWT de serviço do projeto Papiragram |
| `ASAAS_API_KEY` | Chave de sandbox do Asaas | Chave de produção do Asaas |
| `ASAAS_WEBHOOK_TOKEN` | Token do webhook de sandbox | Token distinto, exclusivo de produção |
| `PAPIRAGRAM_APP_ORIGIN` | Origem HTTPS de validação | Origem HTTPS oficial |
| `PAPIRAGRAM_ASAAS_MAX_INSTALLMENTS` | Limite de teste aceito pelo Asaas | Limite validado no gateway |

Use projetos Supabase separados para sandbox e produção. O prefixo de ambiente separa pedidos e eventos financeiros. As configurações e credenciais administrativas ficam nas funções Vercel. O arquivo `.env.example` contém exemplos fictícios. O servidor retorna códigos estruturados e o app mantém o estudo disponível quando a sessão de pagamento falha.

## Acesso e publicação

- A tabela privada `user_subscriptions` guarda vigência por compra e os acessos legados. `get_papiragram_access` informa plano efetivo, cota e salvos da própria conta. Os quatro overloads de `submit_card_answer` mantêm suas assinaturas. Respostas e salvos passam pelo bloqueio da conta. Perfis mantêm seus eventos de XP, tentativas, conquistas e Caderno de Erros.
- Contam questões objetivas ao responder, flashcards nativos e legados ao se autoavaliar, enquetes ao votar, carrosséis ao concluir pelo último slide, resumos ao marcar como lido ou salvar e fotos ao concluir a leitura. As origens abrangidas são o feed geral e as Revisões Rápidas. A arena de fim de semana valida horário e card no servidor. Um desafio novo carrega a referência da resposta de quem o enviou. Um link anterior sem evidência de compartilhamento continua aberto para visitantes e pode consumir cota se a pessoa responder autenticada.
- Grátis pode ler e remover os próprios salvos após um downgrade. As ações dedicadas de revisão, filtros e fila de erros usam RPCs protegidas. Os cards públicos continuam consultáveis no catálogo, necessário para a degustação, o acervo e os links de desafio.
- A personalização inicial usa até duas telas, com edital, bancas opcionais e pulo persistente. Contas anteriores à migration mantêm o fluxo existente. O teste inicial continua no Perfil. A PWA usa a oferta nativa quando disponível, mostra instruções no iOS e adia o convite sete dias após dispensa.
- Objetos e permissões ficam nas migrations `20261212233000` a `20261212233400`. O schema `papiragram_private` hospeda tabelas e views com ACLs restritas. RPCs de estudo, onboarding, consulta e telemetria são para `authenticated`. Reserva, associação do checkout e ingestão financeira são para `service_role`. A escrita direta dos salvos pelos clientes foi revogada.
- O build exclui os scripts dev, os handlers locais de confirmação de checkout e os caminhos de ativação do simulador. `dist` não contém `.env`, funções de pagamento, seeds ou chaves administrativas. O acervo e as fixtures continuam disponíveis localmente.

## Funil do operador

```sql
select *
from papiragram_private.v_funnel_daily
where day >= (now() at time zone 'America/Sao_Paulo')::date - 30
order by day desc;

select *
from papiragram_private.v_paywall_conversion_by_trigger
where day >= (now() at time zone 'America/Sao_Paulo')::date - 30
order by day desc, trigger;
```

A atividade diária mostra eventos e contas únicas por tipo, no dia de São Paulo. A coorte de cadastro divide os primeiros pagamentos em até sete dias pelas contas com cadastro confirmado no dia de origem. A conversão por gatilho divide as contas com pagamento atribuído pelas contas que abriram aquele gatilho no dia. O checkout precisa começar em até 30 minutos da abertura identificada e o mesmo pedido pode pagar em até sete dias. Aberturas repetidas agregam por conta, dia e gatilho. Janelas de sete dias ainda em curso mudam quando chegam confirmações.

O banco registra `signup_completed`, `onboarding_completed` com indicação de pulo, `card_answered`, `daily_limit_reached`, `checkout_started` e `checkout_completed`. A interface registra `paywall_viewed`, `paywall_plan_selected`, `pwa_install_prompt_shown`, `pwa_installed` com sinal nativo, `share_card_generated` e `share_card_shared` após a API nativa resolver. Downloads e cópias não contam como compartilhamentos confirmados.

## Verificação e pendências de publicação

- Consulta MCP em modo leitura conferiu quatro overloads, grants de perfis e salvos e dois acessos Pro legados. O banco ativo não recebeu migrations.
- Build e todos os validadores da raiz passaram. A suíte com PGlite executou 54 testes, incluindo permissões de cliente, cota, salvos, reenvio após troca de dia, downgrade, pedidos, pagamentos duplicados, estorno e atribuição. O teste adicional em Postgres 17 nativo confirmou a espera pelo bloqueio em duas conexões independentes e a rejeição da segunda operação na última vaga, tanto para resposta quanto para salvo.
- Sandbox real pendente de credenciais e entrega dos webhooks. Conferir especialmente os campos de associação propagados pelo Asaas, os retornos de Pix, cartão parcelado e mensal e a entrega de cancelamento, atraso, estorno e contestação. Validar em dispositivos o primeiro card em até 30 segundos, a recuperação da sessão e os temas claro e escuro em 360–430 px. Não houve E2E autônomo.
- Após autorização específica, aplicar migrations, conferir grants no ambiente de destino, configurar webhooks e publicar. A política nasce com `enforce_freemium = false`. A ativação do teto e dos salvos precisa de autorização própria.
