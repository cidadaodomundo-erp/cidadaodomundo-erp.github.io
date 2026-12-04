-- TV da produção (KDS da produção) — 04/12/2026, Fábio escolheu "quadro do dia + relógio + alertas".
-- Leitura sem login (chave anon) só com o que a TV precisa: nome da receita, quantidade, situação e tempos.
-- Sem nome de pessoa, sem custo, sem valor. Desfazer: supabase/tv-producao-desfazer.sql
BEGIN;
CREATE OR REPLACE FUNCTION public.tv_producao_ler(p_loja text DEFAULT 'AGUA VERDE')
RETURNS json LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
WITH hoje AS (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS d),
apont AS (   -- apontamento válido (o corrigido sai, fica a correção)
  SELECT p.* FROM est_producao p
  WHERE p.unidade = p_loja AND NOT EXISTS (SELECT 1 FROM est_producao c WHERE c.corrige_id = p.id)),
plano AS (SELECT * FROM est_plano WHERE unidade = p_loja AND data_para = (SELECT d FROM hoje) ORDER BY id DESC LIMIT 1),
ords_plano AS (SELECT o.* FROM est_ordem o JOIN plano p ON o.id_plano = p.id),
tempo AS (   -- tempo normal de cada receita: mediana das ordens fechadas de uma receita só, até 12 h, últimos 60 dias
  SELECT i.nome_base, round(percentile_cont(0.5) WITHIN GROUP (ORDER BY
           (extract(epoch FROM o.fechada_em - o.iniciada_em) - coalesce(o.segundos_pausada,0)) / 60.0)::numeric) AS min_normal,
         count(*) AS vezes
  FROM est_ordem o JOIN est_ordem_item i ON i.id_ordem = o.id
  WHERE o.unidade = p_loja AND o.situacao = 'FECHADA' AND o.iniciada_em IS NOT NULL
    AND o.fechada_em > now() - interval '60 days'
    AND (SELECT count(*) FROM est_ordem_item x WHERE x.id_ordem = o.id) = 1
    AND extract(epoch FROM o.fechada_em - o.iniciada_em) - coalesce(o.segundos_pausada,0) BETWEEN 60 AND 12*3600
  GROUP BY i.nome_base),
itens AS (
  SELECT pi.nome_base, pi.qtd, pi.un,
    coalesce((SELECT sum(a.qtd) FROM apont a WHERE a.receita = pi.nome_base
              AND (a.id_ordem IN (SELECT id FROM ords_plano) OR (a.id_ordem IS NULL AND a.data = (SELECT d FROM hoje)))), 0) AS feito,
    (SELECT o.situacao FROM ords_plano o JOIN est_ordem_item oi ON oi.id_ordem = o.id
      WHERE oi.nome_base = pi.nome_base ORDER BY o.id DESC LIMIT 1) AS ordem_situacao
  FROM est_plano_item pi JOIN plano p ON pi.id_plano = p.id),
vivas AS (
  SELECT o.id, o.numero, o.data_para, o.situacao, o.familia, o.iniciada_em,
    CASE WHEN o.iniciada_em IS NULL THEN NULL ELSE greatest(0,
      extract(epoch FROM clock_timestamp() - o.iniciada_em) - coalesce(o.segundos_pausada,0)
      - CASE WHEN o.situacao = 'PAUSADA' AND o.pausada_em IS NOT NULL THEN extract(epoch FROM clock_timestamp() - o.pausada_em) ELSE 0 END)::bigint END AS seg_producao,
    (SELECT json_agg(json_build_object('receita', i.nome_base, 'qtd', i.qtd, 'un', i.un) ORDER BY i.nome_base) FROM est_ordem_item i WHERE i.id_ordem = o.id) AS receitas,
    (SELECT max(t.min_normal) FROM est_ordem_item i JOIN tempo t ON t.nome_base = i.nome_base WHERE i.id_ordem = o.id
       AND (SELECT count(*) FROM est_ordem_item x WHERE x.id_ordem = o.id) = 1) AS min_normal,
    (SELECT e.etapa FROM est_ordem_etapa e WHERE e.id_ordem = o.id AND e.iniciada_em IS NOT NULL AND e.fechada_em IS NULL ORDER BY e.ordem DESC LIMIT 1) AS etapa_agora,
    (o.data_para < (SELECT d FROM hoje)
      OR (o.iniciada_em IS NOT NULL AND extract(epoch FROM clock_timestamp() - o.iniciada_em) > 12*3600)) AS esquecida
  FROM est_ordem o
  WHERE o.unidade = p_loja AND o.situacao IN ('ABERTA','EM_PRODUCAO','PAUSADA'))
SELECT json_build_object(
  'agora', clock_timestamp(),
  'dia', (SELECT d FROM hoje),
  'plano', (SELECT json_build_object('situacao', situacao, 'fechado_em', fechado_em) FROM plano),
  'itens', coalesce((SELECT json_agg(json_build_object('receita', nome_base, 'qtd', qtd, 'un', un, 'feito', round(feito::numeric, 1), 'ordem', ordem_situacao)
                     ORDER BY (feito >= qtd), nome_base) FROM itens), '[]'::json),
  'ordens', coalesce((SELECT json_agg(json_build_object('numero', numero, 'para', data_para, 'situacao', situacao, 'familia', familia,
                     'seg_producao', seg_producao, 'min_normal', min_normal, 'etapa', etapa_agora, 'receitas', receitas, 'esquecida', esquecida)
                     ORDER BY esquecida, CASE situacao WHEN 'EM_PRODUCAO' THEN 0 WHEN 'PAUSADA' THEN 1 ELSE 2 END, data_para, numero) FROM vivas), '[]'::json),
  'fechadas_hoje', (SELECT count(*) FROM est_ordem WHERE unidade = p_loja AND situacao = 'FECHADA'
                     AND (fechada_em AT TIME ZONE 'America/Sao_Paulo')::date = (SELECT d FROM hoje)),
  'ultimo_apontamento', (SELECT max(criado_em) FROM est_producao WHERE unidade = p_loja));
$$;
REVOKE EXECUTE ON FUNCTION public.tv_producao_ler(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tv_producao_ler(text) TO anon, authenticated;
COMMIT;
