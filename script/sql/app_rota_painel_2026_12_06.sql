-- 06/12/2026 ERP (rtmgzsikwglsvpopbfbw). Mapa de Pedidos: leitura para o botão "Mandar para o app do motoboy".
-- Só leitura. Não apaga nada. Mesmo acesso da tela (mapa_entrega_pode).
-- Devolve: celulares ativos da loja (motoboy_gps_aparelho) com último sinal de GPS e rotas abertas no app (app_rota).
create or replace function public.app_rota_painel(p_unidade text default 'AGUA VERDE')
returns jsonb language plpgsql stable security definer set search_path to 'public'
as $f$
declare nome_loja text := case p_unidade when 'AGUA VERDE' then 'Água Verde' when 'AHU' then 'Ahú' when 'SÃO BRAZ' then 'São Braz' else p_unidade end;
  ap jsonb; ro jsonb;
begin
  if not mapa_entrega_pode() then raise exception 'sem acesso a esta tela' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('codigo', a.codigo, 'nome', a.nome,
           'sinal', (select to_char(max(p.registrado_em) at time zone 'America/Sao_Paulo','DD/MM HH24:MI') from motoboy_gps_ponto p where p.codigo = a.codigo and p.registrado_em > now() - interval '2 days'))
         order by a.nome, a.codigo), '[]'::jsonb) into ap
    from motoboy_gps_aparelho a where a.ativo and (a.unidade = nome_loja or a.unidade is null);
  select coalesce(jsonb_agg(jsonb_build_object('rota', r.id, 'codigo', r.codigo, 'nome', a.nome, 'status', r.status,
           'criada', to_char(r.criada_em at time zone 'America/Sao_Paulo','HH24:MI'),
           'saiu', to_char(r.saiu_em at time zone 'America/Sao_Paulo','HH24:MI'),
           'total', (select count(*) from app_rota_parada x where x.rota_id = r.id),
           'feitas', (select count(entregue_em) from app_rota_parada x where x.rota_id = r.id),
           'pedidos', (select jsonb_agg(m.id_curto order by x.ordem) from app_rota_parada x join mapa_entrega_ifood m on m.id_pedido = x.id_pedido where x.rota_id = r.id))
         order by r.id), '[]'::jsonb) into ro
    from app_rota r left join motoboy_gps_aparelho a on a.codigo = r.codigo
   where r.unidade = p_unidade and r.status in ('enviada','em_andamento') and r.criada_em > now() - interval '12 hours';
  return jsonb_build_object('aparelhos', ap, 'rotas', ro);
end $f$;
revoke all on function public.app_rota_painel(text) from public, anon;
grant execute on function public.app_rota_painel(text) to authenticated;
