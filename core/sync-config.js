/*
  Configuração da sincronização na nuvem (Supabase).
  Deixe os dois campos vazios para usar o sistema só com o armazenamento do navegador.
  Passo a passo para preencher: docs/supabase.md

  A chave "anon" é pública por desenho: quem protege seus dados é a regra de
  segurança (RLS) criada no banco, não o segredo da chave.
*/
window.ESTUDOS_SYNC_CONFIG = {
  url: "https://nihjxbanrzihdkffnluu.supabase.co",
  anonKey: "sb_publishable_yPoWtRSbNX570lNXwO9MMw_e0ojJRxg"
};
