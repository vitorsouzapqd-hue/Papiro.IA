# Sincronização na nuvem com Supabase

Esta etapa é **opcional**. Sem ela, o sistema funciona normalmente e guarda o progresso só no navegador de cada aparelho. Com ela, o progresso (histórico, caderno de erros, notas, status das questões) fica igual no computador e no celular.

## Como funciona

- O site continua usando o `localStorage` (rápido e funciona offline).
- O arquivo `core/sync.js` envia as mudanças para o Supabase em segundo plano e baixa as mudanças feitas em outros aparelhos.
- O que sincroniza: biblioteca, histórico, progresso, caderno, notas, status das questões, metas de estudo e, no Papiragram, histórico de revisão, Salvos, ofensiva, escudos e conquistas. O tema fica no aparelho.
- O Papiragram combina o histórico por questão, preserva exclusões nos Salvos e soma as novas interações registradas em aparelhos diferentes. Conquistas desbloqueadas são preservadas. Para contadores antigos sem identificação do aparelho, vale o maior total conhecido, para não duplicar dados vindos de uma cópia ou backup.
- Dados do Papiragram que ainda não subiram ficam guardados neste aparelho para o próximo login na mesma conta. O backup manual também inclui os dados do Papiragram.

## Passo a passo

### 1. Criar o projeto
1. Entre em https://supabase.com e crie um projeto gratuito.
2. Em **Project Settings > API**, copie a **Project URL** e a chave **anon public**.

### 2. Criar a tabela
No **SQL Editor** do Supabase, rode:

```sql
create table if not exists public.user_state (
  user_id    uuid not null references auth.users(id) on delete cascade,
  key        text not null,
  value      jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.user_state enable row level security;

create policy "ler o proprio estado" on public.user_state
  for select using (auth.uid() = user_id);
create policy "inserir o proprio estado" on public.user_state
  for insert with check (auth.uid() = user_id);
create policy "atualizar o proprio estado" on public.user_state
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "apagar o proprio estado" on public.user_state
  for delete using (auth.uid() = user_id);
```

As regras de segurança (RLS) garantem que cada conta só enxerga as próprias linhas. Por isso a chave `anon` pode ficar no código sem risco.

### 3. Configurar o login (Google ou E-mail e Senha sem limite de envio)

O plano gratuito do Supabase limita o envio de e-mails a poucos disparos por hora. Para nunca esbarrar em *email rate limit exceeded*, ative uma ou ambas as opções:

**Opção A — Login com Google (recomendado):**
1. Em **Authentication > URL Configuration**, preencha **Site URL** (ex.: `https://seu-projeto.vercel.app`) e adicione `https://seu-projeto.vercel.app/**` e `http://localhost:8765/**` em **Redirect URLs**.
2. Em **Authentication > Providers > Google**, ative o provedor e cole o **Client ID** e **Client Secret** criados no Google Cloud Console (colocando como *Authorized redirect URI* a URL `https://SEU-PROJETO.supabase.co/auth/v1/callback`).

**Opção B — E-mail e Senha imediato (sem envio de e-mail):**
1. Em **Authentication > Providers > Email**, **desative** a opção **Confirm email**.
2. Salve. Assim você e outras pessoas criam conta e entram na hora só com e-mail e senha, sem disparar e-mails.

### 4. Preencher a configuração
Edite `core/sync-config.js`:

```js
window.ESTUDOS_SYNC_CONFIG = {
  url: "https://SEU-PROJETO.supabase.co",
  anonKey: "SUA-CHAVE-ANON"
};
```

### 5. Fazer o primeiro login
1. Abra o Acervo e clique no ícone de nuvem na barra superior.
2. Digite seu e-mail e clique em **Enviar link de acesso**.
3. Abra o e-mail **no mesmo aparelho** e toque no link. A sincronização liga sozinha.
4. Repita nos outros aparelhos com o mesmo e-mail.

### 6. Fechar a porta para outras pessoas
Depois de criar a sua conta, vá em **Authentication > Sign In / Providers** e desligue **Allow new users to sign up**. Assim ninguém além de você consegue criar conta no seu projeto.

## Limites e cuidados

- **Offline:** o que você fizer sem internet fica salvo no aparelho e é enviado na próxima vez que abrir o site conectado.
- **Dois aparelhos ao mesmo tempo:** vale a última alteração. Evite estudar a mesma bateria nos dois ao mesmo tempo.
- **Backup manual:** continua disponível em **Dados > Exportar backup**. Vale exportar de vez em quando.
- **Segurança:** o link de acesso vale para quem abrir o e-mail. Mantenha sua caixa de e-mail protegida.
