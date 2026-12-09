# Checkout do Papiragram

Configure um link HTTPS por plano em `core/papiragram-checkout-config.js`. Os nomes abaixo são exemplos. Use os campos aceitos pelo gateway para metadados, e-mail e retorno.

```js
window.PAPIRAGRAM_CHECKOUT_CONFIG = {
  annual: {
    url: "https://checkout.exemplo.com/oferta-anual",
    userIdParam: "metadata[user_id]",
    emailParam: "email",
    returnUrlParam: "return_url"
  },
  monthly: {
    url: "https://checkout.exemplo.com/oferta-mensal",
    userIdParam: "metadata[user_id]",
    emailParam: "email",
    returnUrlParam: "return_url"
  }
};
```

Autorize o retorno para `reels.html?checkout=return` no gateway. Os links são públicos e só devem incluir identificador do usuário, e-mail e URL de retorno. O token do Supabase fica no aplicativo.

A Edge Function que recebe o webhook precisa validar a assinatura do gateway e associar a transação a uma conta autenticada antes de atualizar o perfil. Trate notificações duplicadas e use eventos confirmados de pagamento, estorno e cancelamento. Guarde as credenciais do gateway e a chave administrativa apenas no ambiente da função. Se o provedor exigir sessão de checkout assinada, substitua a construção do link por uma chamada autenticada a uma função que crie a sessão no servidor.

Para ativação imediata, inclua `papiragram_profiles` na publicação `supabase_realtime`, mantendo a leitura limitada ao próprio usuário. A tela também consulta o perfil periodicamente enquanto aguarda a ativação.
