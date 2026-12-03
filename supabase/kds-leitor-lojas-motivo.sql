-- Leitor de pedidos do iFood (kds_ifood_ler), ajuste de 03/12/2026:
-- 1) guarda junto do evento de negociação (HANDSHAKE_*) o que o iFood manda sobre ele (motivo, ação), sem as fotos;
-- 2) São Braz e Ahú (lojas próprias fora da Água Verde) ganham a linha do pedido na hora do primeiro evento,
--    para a reclamação depois da entrega não se perder. Se o detalhe do pedido não vier, só pula.
-- Cópia da função anterior: tabela _backup_funcao (id 1). Desfazer: executar a definição guardada lá.
do $x$ declare d text := pg_get_functiondef('public.kds_ifood_ler'::regproc); a text; b text; begin
a := $q$jsonb_agg(jsonb_build_object('code',e->>'fullCode','em',e->>'createdAt') order by e->>'createdAt') evs$q$;
b := $q$jsonb_agg(jsonb_build_object('code',e->>'fullCode','em',e->>'createdAt')
                     || case when e->>'fullCode' like 'HANDSHAKE%' and jsonb_typeof(e->'metadata') = 'object'
                             then jsonb_build_object('meta', (e->'metadata') - 'media') else '{}'::jsonb end
                     order by e->>'createdAt') evs$q$;
if position(a in d) = 0 then raise exception 'trecho 1 nao achado'; end if;
d := replace(d, a, b);
a := $q$      if not exists (select 1 from ifood_pedidos_api where id_pedido = v_o.oid::uuid) then
        insert into ifood_pedidos_api$q$;
b := $q$      if not exists (select 1 from ifood_pedidos_api where id_pedido = v_o.oid::uuid)
         and not exists (select 1 from dim_lojas where id_loja = v_loja and unidade = 'AGUA VERDE') then
        select (extensions.http(('GET','https://merchant-api.ifood.com.br/order/v1.0/orders/'||v_o.oid,
           array[extensions.http_header('Authorization','Bearer '||v_tok)],null,null)::extensions.http_request)).content::jsonb into v_det;
        if v_det->>'id' is not null then
          insert into ifood_pedidos_api(id_pedido, id_curto, id_loja, merchant, data, criado_em, status, sem_detalhe,
               ev_visto_em, ev_atualizado_em, ev_situacao, ev_situacao_em, ev_confirmado_em, ev_preparo_em, ev_pronto_em,
               ev_despachado_em, ev_concluido_em, ev_cancelado_em, ev_eventos)
          values (v_o.oid::uuid, v_det->>'displayId', v_loja, v_o.mid::uuid,
               ((v_det->>'createdAt')::timestamptz at time zone 'America/Sao_Paulo')::date, (v_det->>'createdAt')::timestamptz,
               v_o.st, true, now(), now(), v_o.st, v_o.ult, v_o.conf, v_o.prep, v_o.pronto, v_o.desp, v_o.conc, v_o.canc, v_o.evs)
          on conflict (id_pedido) do nothing;
          v_novos := v_novos + 1;
        end if;
      end if;
      if not exists (select 1 from ifood_pedidos_api where id_pedido = v_o.oid::uuid) then
        insert into ifood_pedidos_api$q$;
if position(a in d) = 0 then raise exception 'trecho 2 nao achado'; end if;
d := replace(d, a, b);
execute d; end $x$;
