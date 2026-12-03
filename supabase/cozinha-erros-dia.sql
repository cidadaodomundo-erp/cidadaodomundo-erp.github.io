-- Aba Cozinha: erros do dia (03/12/2026)
-- Erro do dia = reclamação aberta pelo cliente no iFood DEPOIS que o pedido foi entregue
-- (evento HANDSHAKE_DISPUTE depois de CONCLUDED, lido pelo leitor de pedidos do iFood do ERP).
-- O dia começa às 06h (madrugada conta no dia anterior), como na TV da cozinha.
-- Avaliações de 1 e 2 estrelas do dia vêm à parte (não entram na contagem).
-- Só lê dados do ERP. Não grava nada.

create or replace function public.cozinha_pode() returns boolean language sql stable security definer set search_path to 'public' as $$
  select auth.uid() is not null and (coalesce(tr_meu_papel(),'') = 'DONO' or eh_dono()
         or coalesce(meus_modulos(), '{}'::text[]) && array['cozinha','kds'])
$$;

create or replace function public.cozinha_erros_dia(p_dia date default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_dia date := coalesce(p_dia, ((now() at time zone 'America/Sao_Paulo') - interval '6 hours')::date);
  v_ini timestamptz := (v_dia::text || ' 06:00 America/Sao_Paulo')::timestamptz;
  v_fim timestamptz := ((v_dia + 1)::text || ' 06:00 America/Sao_Paulo')::timestamptz;
begin
  if not public.cozinha_pode() then raise exception 'sem acesso à Cozinha'; end if;
  return (
  with ped as (
    select a.id_loja, a.id_curto, a.total_pago_cliente, a.cancelamento_tipo, a.reembolso_categorias, a.reembolso_valor,
           (select min((x->>'em')::timestamptz) from jsonb_array_elements(a.ev_eventos) x where x->>'code' = 'HANDSHAKE_DISPUTE') disp,
           coalesce((select min((x->>'em')::timestamptz) from jsonb_array_elements(a.ev_eventos) x where x->>'code' = 'CONCLUDED'),
                    a.ev_concluido_em, a.concluido_em) conc,
           (select x->'meta' from jsonb_array_elements(a.ev_eventos) x where x->>'code' = 'HANDSHAKE_DISPUTE' and x ? 'meta'
             order by x->>'em' limit 1) meta
      from ifood_pedidos_api a
     where a.criado_em >= v_ini - interval '2 days' and a.criado_em < v_fim
       and a.ev_eventos::text like '%HANDSHAKE_DISPUTE%'),
  erros as (
    select p.*, l.nome_loja, l.unidade from ped p join dim_lojas l using (id_loja)
     where p.conc is not null and p.disp > p.conc and p.disp >= v_ini and p.disp < v_fim),
  sem7 as (
    select ((p.disp at time zone 'America/Sao_Paulo') - interval '6 hours')::date d, l.unidade, count(*) n
      from (select a.id_loja,
                   (select min((x->>'em')::timestamptz) from jsonb_array_elements(a.ev_eventos) x where x->>'code' = 'HANDSHAKE_DISPUTE') disp,
                   coalesce((select min((x->>'em')::timestamptz) from jsonb_array_elements(a.ev_eventos) x where x->>'code' = 'CONCLUDED'),
                            a.ev_concluido_em, a.concluido_em) conc
              from ifood_pedidos_api a
             where a.criado_em >= v_ini - interval '9 days' and a.criado_em < v_fim
               and a.ev_eventos::text like '%HANDSHAKE_DISPUTE%') p
      join dim_lojas l using (id_loja)
     where p.conc is not null and p.disp > p.conc and p.disp >= v_ini - interval '6 days' and p.disp < v_fim
     group by 1, 2),
  aval as (
    select l.unidade, v.id_pedido_curto, v.nota, v.tags, left(v.comentario, 240) comentario, v.avaliado_em
      from ifood_avaliacoes_api v join dim_lojas l on l.id_loja = v.id_loja
     where v.avaliado_em >= v_ini and v.avaliado_em < v_fim and v.nota <= 2),
  cobertura as (
    select l.unidade, max(a.ev_visto_em) ultimo
      from dim_lojas l left join ifood_pedidos_api a on a.id_loja = l.id_loja and a.criado_em > now() - interval '2 days'
     where l.unidade in ('AGUA VERDE','SÃO BRAZ','AHU')
     group by 1)
  select jsonb_build_object(
    'dia', v_dia, 'agora', now(),
    'erros', coalesce((select jsonb_agg(jsonb_build_object(
        'loja', e.unidade, 'marca', e.nome_loja, 'pedido', e.id_curto,
        'hora', to_char(e.disp at time zone 'America/Sao_Paulo', 'HH24:MI'), 'ts', e.disp,
        'entregue', to_char(e.conc at time zone 'America/Sao_Paulo', 'HH24:MI'),
        'motivo', nullif(btrim(coalesce(e.meta->>'message', '')), ''),
        'acao', e.meta->>'action',
        'tipo', case
          when e.meta is null then null
          when lower(coalesce(e.meta->>'message','') || ' ' || coalesce(e.meta::text,'')) ~ '(bebida|refri|coca|guaran|suco|cerveja|[aá]gua\M|lata)' and lower(coalesce(e.meta->>'message','')) ~ '(falt|n[aã]o (veio|recebi|chegou)|esquec)' then 'Faltou bebida'
          when lower(coalesce(e.meta->>'message','')) ~ '(falt|n[aã]o (veio|recebi|chegou|entreg)|incomplet|esquec)' then 'Faltou item'
          when lower(coalesce(e.meta->>'message','')) ~ '(errad|trocad|diferente)' then 'Veio errado ou trocado'
          when lower(coalesce(e.meta->>'message','')) ~ '(fri[oa]|gelad|cru|queimad|qualidade|estragad|ruim|cabelo|p[eê]lo|sabor)' then 'Qualidade da comida'
          when lower(coalesce(e.meta->>'message','')) ~ '(derram|vazou|amass|embalag|violad|lacre)' then 'Embalagem ou sacola'
          else 'Outro motivo' end,
        'reembolso', case when e.cancelamento_tipo = 'TOTAL' then 'devolveu tudo'
                          when e.reembolso_valor > 0 then 'devolveu R$ ' || replace(to_char(e.reembolso_valor, 'FM999990.00'), '.', ',')
                          else null end)
        order by e.disp desc) from erros e), '[]'::jsonb),
    'semana', coalesce((select jsonb_agg(jsonb_build_object('dia', s.d, 'loja', s.unidade, 'n', s.n) order by s.d, s.unidade) from sem7 s), '[]'::jsonb),
    'avaliacoes', coalesce((select jsonb_agg(jsonb_build_object('loja', a.unidade, 'pedido', a.id_pedido_curto, 'nota', a.nota,
        'tags', a.tags, 'comentario', a.comentario, 'hora', to_char(a.avaliado_em at time zone 'America/Sao_Paulo', 'HH24:MI'))
        order by a.avaliado_em desc) from aval a), '[]'::jsonb),
    'avaliacoes_lidas_em', (select max(lido_em) from ifood_avaliacoes_api),
    'leitura_desde', (select min(z.d) from (select ((a.criado_em at time zone 'America/Sao_Paulo') - interval '6 hours')::date d
                          from ifood_pedidos_api a where a.ev_eventos is not null and a.criado_em > now() - interval '60 days'
                         group by 1 having count(*) >= 200) z),
    'leitura_desde_loja', (select jsonb_object_agg(z.unidade, z.d) from (
        select y.unidade, min(y.d) d from (
        select l.unidade, ((a.criado_em at time zone 'America/Sao_Paulo') - interval '6 hours')::date d
          from ifood_pedidos_api a join dim_lojas l using (id_loja)
         where a.ev_eventos is not null and a.criado_em > now() - interval '60 days' and l.unidade in ('AGUA VERDE','SÃO BRAZ','AHU')
           and (l.unidade <> 'AGUA VERDE' or a.criado_em >= '2026-11-30 06:00-03')
         group by l.unidade, ((a.criado_em at time zone 'America/Sao_Paulo') - interval '6 hours')::date having count(*) >= 5) y
         group by 1) z),
    'cobertura', coalesce((select jsonb_object_agg(c.unidade, c.ultimo) from cobertura c), '{}'::jsonb))
  );
end $$;

grant execute on function public.cozinha_pode(), public.cozinha_erros_dia(date) to authenticated;
revoke execute on function public.cozinha_pode(), public.cozinha_erros_dia(date) from anon, public;

-- Desfazer:
-- drop function if exists public.cozinha_erros_dia(date);
-- drop function if exists public.cozinha_pode();
