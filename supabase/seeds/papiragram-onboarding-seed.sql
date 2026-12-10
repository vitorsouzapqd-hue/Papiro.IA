-- Carga de conteúdo da trilha universal. Execute apenas após autorizar a publicação.
-- Usa o schema existente. Se já houver trilha universal, a carga inteira é cancelada.
-- Na ausência de tópicos folha específicos, vinculamos os cards ao agrupamento existente.
-- Referências jurídicas: CF/88, arts. 5º, XI e LXXII e 12, § 3º. Súmula 473 do STF.
do $seed$
declare
  item record;
  questions uuid[] := array_fill(null::uuid, array[10]);
  carousels uuid[] := array_fill(null::uuid, array[10]);
  new_card_id uuid;
begin
  lock table public.onboarding_sequence_cards in share row exclusive mode;
  if exists (select 1 from public.onboarding_sequence_cards where exam_template_id is null) then
    raise exception 'Já existe uma trilha universal. A carga foi cancelada.';
  end if;

  for item in
    select * from jsonb_to_recordset($papiragram_onboarding$
[
  {"n":1,"discipline":"40a7f1bd-0020-44a4-9089-86f944c9e6e6","node":"a8563d28-ba60-4c21-9977-dc9bec4e1ccd","tier":"letra_lei","type":"question","payload":{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"A casa é asilo inviolável do indivíduo; contudo, em caso de flagrante delito ou desastre, ou para prestar socorro, é permitido nela ingressar sem o consentimento do morador, a qualquer hora do dia ou da noite.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"C","comentario":"Art. 5º, XI, CF/88. Apenas a determinação judicial exige ingresso durante o dia. Flagrante, desastre e socorro autorizam entrada a qualquer hora.","ponto_chave":"Dia = ordem judicial. Qualquer hora = flagrante, desastre ou socorro."}},
  {"n":2,"discipline":"63f6275e-95cb-4cbe-8b97-1f9591477901","node":"16a6cd2b-a378-4ca6-96d8-213f29a502eb","tier":"letra_lei","type":"question","payload":{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"No trecho 'O candidato passou à revisar o edital diariamente', o emprego do acento indicativo de crase em 'à' está gramaticalmente correto.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"E","comentario":"Crase é proibida antes de verbos (revisar), pois verbos não admitem artigo definido feminino. Forma correta: \"passou a revisar\".","ponto_chave":"Antes de verbo, nunca há crase."}},
  {"n":3,"discipline":"c94822a2-0a15-44cc-b882-3cb50b7c279d","node":"177c56d2-5a57-4a38-a2fd-ffc4d5f65562","tier":"cebraspe","type":"question","payload":{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"O Poder Judiciário, no exercício de sua função jurisdicional típica, pode revogar ato administrativo discricionário editado pelo Poder Executivo quando verificar que ele se tornou inconveniente ao interesse público.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"E","comentario":"O Judiciário só pode anular atos do Executivo por ilegalidade. A revogação (mérito: conveniência e oportunidade) é privativa da própria Administração que editou o ato.","ponto_chave":"Judiciário anula (ilegalidade), mas nunca revoga ato de outro Poder."}},
  {"n":3,"discipline":"c94822a2-0a15-44cc-b882-3cb50b7c279d","node":"177c56d2-5a57-4a38-a2fd-ffc4d5f65562","tier":"cebraspe","type":"carousel","payload":{"titulo":"Anulação vs. Revogação em 10 segundos","handle":"@papiro","slides":[{"ordem":1,"titulo":"A pegadinha clássica","corpo":"Anular ≠ Revogar. O Cebraspe troca essas duas palavras o tempo todo para testar os limites do controle judicial."},{"ordem":2,"titulo":"Anulação (Ilegalidade)","corpo":"Ato com vício de lei. Pode ser feita pela Administração ou pelo Judiciário. Efeitos retroativos (ex tunc)."},{"ordem":3,"titulo":"Revogação (Mérito)","corpo":"Ato legal, mas inconveniente. Só a própria Administração faz. O Judiciário nunca revoga ato do Executivo. Efeitos daqui para frente (ex nunc)."}]}},
  {"n":4,"discipline":"c94822a2-0a15-44cc-b882-3cb50b7c279d","node":"177c56d2-5a57-4a38-a2fd-ffc4d5f65562","tier":"letra_lei","type":"question","payload":{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"A Administração Pública pode anular seus próprios atos quando eivados de vícios que os tornam ilegais, bem como revogá-los, por motivo de conveniência ou oportunidade, respeitados os direitos adquiridos.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"C","comentario":"Redação consolidada na Súmula 473 do STF. Ilegalidade gera anulação; conveniência e oportunidade geram revogação.","ponto_chave":"Súmula 473 STF: ilegalidade → anula; mérito → revoga."}},
  {"n":5,"discipline":"63f6275e-95cb-4cbe-8b97-1f9591477901","node":"058ff1ca-62ba-42ca-95da-4d88614a432e","tier":"cebraspe","type":"question","payload":{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"Na frase 'Os servidores aprovados no último concurso nacional, tomaram posse na semana passada', a vírgula empregada é obrigatória para destacar a extensão do sujeito.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"E","comentario":"Regra absoluta: nunca se separa o sujeito do verbo por uma única vírgula, por mais longo que o sujeito seja.","ponto_chave":"Sujeito e verbo nunca se separam por vírgula simples."}},
  {"n":5,"discipline":"63f6275e-95cb-4cbe-8b97-1f9591477901","node":"058ff1ca-62ba-42ca-95da-4d88614a432e","tier":"cebraspe","type":"carousel","payload":{"titulo":"3 regras de vírgula que salvam pontos","handle":"@papiro","slides":[{"ordem":1,"titulo":"O que realmente cai","corpo":"Em questões de pontuação, identifique primeiro o SUJEITO, o VERBO e o complemento."},{"ordem":2,"titulo":"Proibição absoluta","corpo":"Nunca separe sujeito do verbo (\"Os agentes, chegaram\") nem verbo do complemento (\"O juiz assinou, a sentença\")."},{"ordem":3,"titulo":"Explicativa vs. Restritiva","corpo":"Com vírgula, refere-se a todos do grupo; sem vírgula, restringe a apenas uma parte. Mudou a vírgula, mudou o sentido."}]}},
  {"n":6,"discipline":"40a7f1bd-0020-44a4-9089-86f944c9e6e6","node":"92523f9c-0a2d-49c3-ae36-51cbfc6f4f07","tier":"letra_lei","type":"question","payload":{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"O habeas data é o remédio constitucional adequado para assegurar o conhecimento de informações relativas à pessoa do impetrante constantes de registros ou bancos de dados de entidades governamentais ou de caráter público.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"C","comentario":"Art. 5º, LXXII, da Constituição. O habeas data permite ao impetrante conhecer informações sobre si em registros governamentais ou de caráter público.","ponto_chave":"Habeas data = dados da própria pessoa do impetrante."}},
  {"n":7,"discipline":"63f6275e-95cb-4cbe-8b97-1f9591477901","node":"f760cb84-5c02-4568-b32f-650f2ea0cd75","tier":"cebraspe","type":"question","payload":{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"A oração 'Devem haver soluções mais rápidas para o problema' respeita a norma-padrão da língua portuguesa quanto à concordância verbal, pois o verbo auxiliar concorda com o termo 'soluções'.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"E","comentario":"O verbo haver no sentido de existir é impessoal e transmite a impessoalidade ao verbo auxiliar. Forma correta: \"Deve haver soluções...\".","ponto_chave":"Em locução com haver (= existir), o verbo auxiliar fica sempre no singular."}},
  {"n":7,"discipline":"63f6275e-95cb-4cbe-8b97-1f9591477901","node":"f760cb84-5c02-4568-b32f-650f2ea0cd75","tier":"cebraspe","type":"carousel","payload":{"titulo":"O efeito do verbo HAVER em 10 segundos","handle":"@papiro","slides":[{"ordem":1,"titulo":"Verbo impessoal","corpo":"No sentido de existir, haver não tem sujeito e fica travado na 3ª pessoa do singular."},{"ordem":2,"titulo":"Na locução verbal","corpo":"O verbo auxiliar herda a impessoalidade. Errado: \"Podem haver erros\". Certo: \"Pode haver erros\" / \"Deve haver soluções\"."},{"ordem":3,"titulo":"A troca que derruba","corpo":"O verbo EXISTIR é pessoal e vai ao plural normalmente (\"Devem existir soluções\"). Só o haver trava no singular."}]}},
  {"n":8,"discipline":"63f6275e-95cb-4cbe-8b97-1f9591477901","node":"f760cb84-5c02-4568-b32f-650f2ea0cd75","tier":"cebraspe","type":"question","payload":{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"Em conformidade com a norma-padrão, está correta a concordância verbal na frase 'Pode haver novas alterações no cronograma, mas devem existir avisos prévios'.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"C","comentario":"Pode haver\" permanece no singular (haver impessoal) e \"devem existir\" flexiona no plural concordando com o sujeito \"avisos prévios\".","ponto_chave":"Pode haver (singular) + devem existir (plural)."}},
  {"n":9,"discipline":"40a7f1bd-0020-44a4-9089-86f944c9e6e6","node":"40a7f1bd-0020-44a4-9089-86f944c9e6e6","tier":"lei_seca_modificada","type":"question","payload":{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"O cargo de Ministro de Estado da Defesa é privativo de brasileiro nato, ao passo que o de Presidente do Senado Federal pode ser ocupado por brasileiro naturalizado.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"E","comentario":"Ambos são privativos de brasileiro nato (Art. 12, § 3º, CF/88. mnemônico MP3.COM: Ministro do STF, Presidentes da República/Câmara/Senado, Carreira diplomática, Oficial das Forças Armadas e Ministro da Defesa).","ponto_chave":"MP3.COM = todos privativos de brasileiro nato."}},
  {"n":10,"discipline":"c94822a2-0a15-44cc-b882-3cb50b7c279d","node":"c94822a2-0a15-44cc-b882-3cb50b7c279d","tier":"cebraspe","type":"question","payload":{"banca":"Estilo Cebraspe","ano":null,"orgao":"","formato":"certo_errado","enunciado":"A autoexecutoriedade, atributo do poder de polícia, permite à Administração Pública executar diretamente determinadas decisões administrativas, independentemente de prévia autorização judicial, quando prevista em lei ou em situações de urgência.","alternativas":[{"id":"C","texto":"Certo"},{"id":"E","texto":"Errado"}],"gabarito":"C","comentario":"A autoexecutoriedade dispensa ordem judicial prévia (ex.: interdição de local irregular), mas não está presente em todos os atos. a cobrança forçada de multas, por exemplo, depende de via judicial.","ponto_chave":"Autoexecutoriedade = executa direto, sem autorização judicial prévia (salvo exceções como cobrança de multa)."}}
]
$papiragram_onboarding$::jsonb)
      as i(n int, discipline uuid, node uuid, tier text, type text, payload jsonb)
  loop
    insert into public.feed_cards
      (card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload, ai_batch_id)
    values
      (item.type::public.card_type_enum, 'aprovado', item.discipline, item.node,
       item.tier::public.difficulty_tier_enum, item.payload, 'papiragram-onboarding-universal-v1')
    returning id into new_card_id;

    if item.type = 'question' then
      questions[item.n] := new_card_id;
    else
      carousels[item.n] := new_card_id;
    end if;
  end loop;

  insert into public.onboarding_sequence_cards
    (step_order, card_id, reinforcement_card_id, bonus_card_id, is_trap, trap_accuracy_label)
  select step::smallint, questions[step],
    case when step in (3, 7) then carousels[step] end,
    case when step = 5 then carousels[step] end,
    step in (3, 7),
    case when step in (3, 7) then 'Pegadinha vencida de primeira' end
  from generate_series(1, 10) as s(step);
end;
$seed$;
