UPDATE public.exam_template_nodes etn
SET
  editorial_tier = CASE
    WHEN tn.name ILIKE '%Haver%' OR tn.name ILIKE '%Crase%' OR tn.name ILIKE '%Domicílio%'
      OR tn.name ILIKE '%Inquérito%' OR tn.name ILIKE '%Excludentes%' OR tn.name ILIKE '%Anulação%'
    THEN 'P1'
    WHEN tn.name ILIKE '%Vírgula%' OR tn.name ILIKE '%Flagrante%' OR tn.name ILIKE '%Provas Ilícitas%'
      OR tn.name ILIKE '%Peculato%' OR tn.name ILIKE '%Remédios%' OR tn.name ILIKE '%PATI%'
      OR tn.name ILIKE '%Elementos do Ato%'
    THEN 'P2'
    ELSE 'P3'
  END,
  priority_order = CASE
    WHEN tn.name ILIKE '%Haver%' THEN 10
    WHEN tn.name ILIKE '%Excludentes%' THEN 12
    WHEN tn.name ILIKE '%Inquérito%' THEN 14
    WHEN tn.name ILIKE '%Crase%' THEN 16
    WHEN tn.name ILIKE '%Domicílio%' THEN 18
    WHEN tn.name ILIKE '%Anulação%' THEN 20
    WHEN tn.name ILIKE '%Vírgula%' THEN 30
    WHEN tn.name ILIKE '%Flagrante%' THEN 32
    WHEN tn.name ILIKE '%Provas Ilícitas%' THEN 34
    WHEN tn.name ILIKE '%Peculato%' THEN 36
    WHEN tn.name ILIKE '%Remédios%' THEN 38
    WHEN tn.name ILIKE '%PATI%' THEN 40
    WHEN tn.name ILIKE '%Elementos do Ato%' THEN 42
    ELSE 80
  END
FROM public.taxonomy_nodes tn
WHERE tn.id = etn.node_id;

UPDATE public.feed_cards fc
SET
  concept_key = COALESCE(
    NULLIF(fc.concept_key, ''),
    COALESCE(tn.slug, 'card-' || left(fc.id::text, 8))
  ),
  legal_refs = CASE
    WHEN COALESCE(array_length(fc.legal_refs, 1), 0) > 0 THEN fc.legal_refs
    WHEN tn.name ILIKE '%Domicílio%' THEN ARRAY['CF-5-XI']
    WHEN tn.name ILIKE '%Sigilo%' THEN ARRAY['CF-5-XII']
    WHEN tn.name ILIKE '%Reunião%' THEN ARRAY['CF-5-XVI']
    WHEN tn.name ILIKE '%Remédios%' THEN ARRAY['CF-5-LXVIII', 'CF-5-LXIX']
    WHEN tn.name ILIKE '%Júri%' THEN ARRAY['CF-5-XXXVIII']
    WHEN tn.name ILIKE '%Extradição%' THEN ARRAY['CF-5-LI']
    WHEN tn.name ILIKE '%Excludentes%' THEN ARRAY['CP-23', 'CP-25']
    WHEN tn.name ILIKE '%Dolo%' THEN ARRAY['CP-18']
    WHEN tn.name ILIKE '%Erro de Tipo%' THEN ARRAY['CP-20', 'CP-21']
    WHEN tn.name ILIKE '%Tentativa%' THEN ARRAY['CP-14', 'CP-15']
    WHEN tn.name ILIKE '%Peculato%' THEN ARRAY['CP-312', 'CP-316', 'CP-317']
    WHEN tn.name ILIKE '%Inquérito%' OR tn.name ILIKE '%Arquivamento%' THEN ARRAY['CPP-4-23', 'CPP-28']
    WHEN tn.name ILIKE '%Flagrante%' THEN ARRAY['CPP-301', 'CPP-302']
    WHEN tn.name ILIKE '%Prisão Preventiva%' THEN ARRAY['CPP-312', 'CPP-313']
    WHEN tn.name ILIKE '%Provas Ilícitas%' THEN ARRAY['CPP-157', 'CF-5-LVI']
    WHEN tn.name ILIKE '%Anulação%' THEN ARRAY['STF-SUM-473', 'L9784-53']
    WHEN tn.name ILIKE '%Atributos%' OR tn.name ILIKE '%Elementos%' OR tn.name ILIKE '%Convalidação%' OR tn.name ILIKE '%Cassação%' THEN ARRAY['L9784-2', 'L4717-2']
    WHEN tn.name ILIKE '%Anterioridade%' THEN ARRAY['CF-150-III']
    WHEN tn.name ILIKE '%Legalidade Tributária%' THEN ARRAY['CF-150-I', 'CTN-97']
    WHEN tn.name ILIKE '%Imunidades%' THEN ARRAY['CF-150-VI']
    WHEN tn.name ILIKE '%Espécies Tributárias%' THEN ARRAY['CF-145', 'CTN-5']
    WHEN tn.name ILIKE '%Obrigação Tributária%' THEN ARRAY['CTN-113', 'CTN-114']
    WHEN tn.name ILIKE '%Crase%' THEN ARRAY['GRAM-CRASE']
    WHEN tn.name ILIKE '%Vírgula%' THEN ARRAY['GRAM-PONTUACAO']
    WHEN tn.name ILIKE '%Haver%' THEN ARRAY['GRAM-CONCORDANCIA']
    ELSE ARRAY['EDITAL-BASE']
  END
FROM public.taxonomy_nodes tn
WHERE tn.id = fc.primary_node_id
  AND fc.status = 'aprovado';
