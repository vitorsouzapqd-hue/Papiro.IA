# Atualizações da PWA

O Papiragram e o Acervo compartilham o worker na raiz do domínio. No iOS em modo standalone, o sistema pode suspender o JavaScript em segundo plano ou restaurar uma página via bfcache. A checagem acontece assim que a página volta a executar. A primeira atualização depende de rede disponível.

## Publicação e identificação

- A Vercel serve somente o pacote gerado por `node tools/build-public.cjs`. O build calcula um identificador a partir dos arquivos públicos, do worker e do próprio empacotador. O mesmo identificador vai para `sw.js` e para `APP_VERSION` em `core/pwa.js`.
- O build atualiza os `?v=` de JavaScript e CSS em todos os HTMLs publicados, com hashes do conteúdo. O cache usa a URL completa, inclusive `?v=`. O worker confere os bytes antes de guardar um arquivo versionado.
- A Vercel usa `no-cache, no-store, must-revalidate`, `Pragma: no-cache` e `Expires: 0` para o worker e os dois manifestos. A raiz e os HTMLs revalidam a cada navegação. Assets versionados usam cache HTTP, e uma mudança de conteúdo gera uma URL diferente.

## Instalação e navegação

- O worker valida o pré-cache essencial antes de chamar `skipWaiting()`. A mensagem `SKIP_WAITING` também promove uma instalação concluída. Se a instalação falhar, o cache novo é descartado e o anterior continua disponível.
- Ao ativar, o worker remove os caches antigos do Papiro IA e executa `clients.claim()`. Caches de outros serviços na mesma origem e dados de estudo ficam fora dessa limpeza.
- Navegações usam Network-First com `cache: "no-store"` e timeout de **3,5 segundos**. HTML válido fica disponível para fallback offline. O worker e os manifestos vão direto à rede. JS, CSS, fontes e mídia usam Cache-First. Avatares e fotos entram sob demanda.

## Atualização no aparelho

- Todas as páginas carregam `core/pwa.js`. Ele registra o worker com `updateViaCache: "none"`, verifica imediatamente e acompanha instalações em andamento.
- A checagem volta a rodar ao retornar ao primeiro plano, restaurar a página via `pageshow`, recuperar a conexão e a cada 15 minutos com a página visível. As checagens automáticas têm intervalo mínimo de 30 segundos.
- No `controllerchange`, a página compara sua versão com a do worker. A recarga acontece no primeiro plano e respeita uma trava de **10 segundos** por aba, salva em `sessionStorage`. Se o armazenamento estiver bloqueado, a recarga automática fica desabilitada para evitar loops.
- **Perfil → Sua conta → Verificar atualizações** mostra a versão da página e força a checagem. Se o worker já estiver atualizado e a página estiver na versão anterior, o mesmo fluxo de recarga é acionado. Uma checagem sem rede informa que a versão não pôde ser verificada.

## Viewport e safe area

- As páginas do app usam `width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover` e as metatags standalone com barra de status `black-translucent`.
- Use `width: 100%` e `box-sizing: border-box` nos frames e wrappers. Evite `100vw` em cabeçalhos, cards e modais. A folha compartilhada `styles/pwa-viewport.css` contém o overflow horizontal, respeita os recortes laterais e mantém campos de formulário em pelo menos 16px no mobile.
- No Papiragram, o cabeçalho usa fundo opaco e reserva `env(safe-area-inset-top)` dentro da sua altura. O Acervo reserva o topo no documento. Modais podem reservar o mesmo espaço na moldura externa, sem somar a margem ao cabeçalho. O dock mantém a distância do indicador de início com `env(safe-area-inset-bottom)`.
- Na abertura standalone, `core/pwa.js` reposiciona a janela na origem e trata gestos de pinça. A interceptação deixa livre a rolagem com um dedo. Conserve o mesmo arquivo compartilhado em todas as páginas.

## Checklist obrigatório de deploy

1. Para cada alteração em `.html`, `.css` ou `core/*.js`, gere o pacote e confirme a mudança do identificador em `dist/sw.js` e dos `?v=` dos assets alterados em `dist/`. Os hashes são gerados pelo build. Evite publicar HTML de uma revisão com assets de outra.
2. Rode os cinco validadores estáticos e o teste unitário de atualização previsto em `AGENTS.md`.
3. No deploy, confira os cabeçalhos da raiz, de `/reels.html`, de `/sw.js` e dos dois manifestos. Confira também que um asset com o novo `?v=` retorna HTTP 200.
4. Na verificação manual, use uma instalação anterior em iOS, Android ou desktop. Volte ao app com rede, confirme a nova versão no Perfil e teste o fallback sem conexão. Confira Feed, Progresso e um formulário em retrato e paisagem, incluindo o recorte, o teclado e o dock.

### Foto de perfil

A foto escolhida no Perfil é recortada no aparelho e gravada na tabela privada `papiragram_profile_photos` do Supabase. O Perfil e o dock consultam a foto da conta ao abrir o app e ao voltar ao primeiro plano. Se houver uma foto antiga no navegador e a conta ainda não tiver registro, o app importa a imagem. A remoção grava um valor vazio para evitar que a foto antiga reapareça.
