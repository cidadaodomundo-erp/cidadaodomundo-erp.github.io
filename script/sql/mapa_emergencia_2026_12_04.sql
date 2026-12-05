-- 04/12/2026 ERP (rtmgzsikwglsvpopbfbw). Mapa de Pedidos: modo emergência + escala dos motoboys. Ok do Fábio 04/12 19h36 ("Liberar para a equipe do delivery", só em emergência).
-- Inclui o GPS do app do motoboy (motoboy_gps_ponto) da loja na leitura do mapa.
-- Não apaga nada. Não escreve no iFood nem no TrackEat.
-- Quem vê a tela: quem vê pessoal OU login com 'mapaped' ou 'chegada' no painel_acesso.
-- Quem mexe (rota/Saiu/Entregue): quem vê pessoal sempre; a equipe só com o modo emergência ligado.
insert into rmb_config(chave, valor, descricao, atualizado_em) values ('mapa_emergencia','off','Mapa de Pedidos: modo emergência (on = equipe pode montar rota e marcar Saiu). Só quem vê pessoal liga.', now())
  on conflict (chave) do nothing;

create or replace function public.mapa_emergencia_ligado() returns boolean language sql stable security definer set search_path to 'public'
as $f$ select coalesce((select valor from rmb_config where chave='mapa_emergencia'),'off') = 'on' $f$;

create or replace function public.mapa_entrega_pode() returns boolean language sql stable security definer set search_path to 'public'
as $f$ select coalesce(pode_ver_pessoal(),false) or exists (select 1 from painel_acesso a
   where lower(a.email) = lower(coalesce(auth.jwt()->>'email','')) and (a.modulos && array['mapaped','chegada'])) $f$;

create or replace function public.mapa_emergencia_mudar(p_ligar boolean) returns jsonb language plpgsql security definer set search_path to 'public'
as $f$
begin
  if not pode_ver_pessoal() then raise exception 'só o Fábio liga ou desliga o modo emergência' using errcode='42501'; end if;
  update rmb_config set valor = case when p_ligar then 'on' else 'off' end, atualizado_em = now() where chave='mapa_emergencia';
  return jsonb_build_object('ok', true, 'emergencia', p_ligar);
end $f$;

revoke all on function public.mapa_emergencia_ligado() from public, anon;
revoke all on function public.mapa_entrega_pode() from public, anon;
revoke all on function public.mapa_emergencia_mudar(boolean) from public, anon;
grant execute on function public.mapa_emergencia_ligado() to authenticated;
grant execute on function public.mapa_entrega_pode() to authenticated;
grant execute on function public.mapa_emergencia_mudar(boolean) to authenticated;

create or replace function public.mapa_entrega_ifood_tela(p_unidade text default 'AGUA VERDE', p_horas int default 3)
returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare gps jsonb; esc jsonb; emerg boolean := mapa_emergencia_ligado(); h int := least(greatest(coalesce(p_horas,3),1),12); r jsonb; g jsonb; lj jsonb; sinal jsonb;
begin
  if not mapa_entrega_pode() then raise exception 'sem acesso a esta tela' using errcode='42501'; end if;
  if coalesce(p_unidade,'') not in ('AGUA VERDE','AHU','SÃO BRAZ') then raise exception 'loja não atendida: %', p_unidade using errcode='22023'; end if;
  -- posição da loja (endereço comercial; loja_ponto_gps está vazia em 04/12)
  lj := case p_unidade when 'AGUA VERDE' then '{"lat":-25.45009,"lng":-49.2817774,"nome":"Água Verde"}'::jsonb
                       when 'AHU' then '{"lat":-25.400634,"lng":-49.260455,"nome":"Ahú"}'::jsonb
                       else '{"lat":-25.4154795,"lng":-49.3509803,"nome":"São Braz"}'::jsonb end;
  select jsonb_build_object('status',status,'texto',texto,'em',to_char(ultimo_sinal at time zone 'America/Sao_Paulo','HH24:MI:SS')) into sinal from robo_sinal where robo='mapa-entrega-ifood';
  select coalesce(jsonb_agg(jsonb_build_object(
      'ifood', m.id_curto, 'marca', m.marca, 'cliente', m.cliente, 'end', m.endereco, 'bairro', m.bairro,
      'lat', m.lat, 'lng', m.lng, 'itens', m.itens,
      'entrou', to_char(m.criado_em at time zone 'America/Sao_Paulo','HH24:MI'),
      'min', floor(extract(epoch from now()-m.criado_em)/60)::int,
      'prometido', to_char(m.prometido_em at time zone 'America/Sao_Paulo','HH24:MI'),
      'falta_prom', floor(extract(epoch from m.prometido_em-now())/60)::int,
      'status', case when p.cancelado_em is not null or p.ev_cancelado_em is not null then 'CANCELLED' else coalesce(p.ev_situacao, p.status) end,
      'saiu', to_char(coalesce(p.ev_despachado_em,p.despachado_em) at time zone 'America/Sao_Paulo','HH24:MI'),
      'entregue', to_char(coalesce(p.ev_concluido_em,p.concluido_em) at time zone 'America/Sao_Paulo','HH24:MI'),
      'casa_motoboy', dsp.motoboy,
      'casa_saiu', to_char(dsp.saiu_em at time zone 'America/Sao_Paulo','HH24:MI'),
      'casa_entregue', to_char(dsp.entregue_em at time zone 'America/Sao_Paulo','HH24:MI'))
      order by m.criado_em), '[]'::jsonb) into r
    from mapa_entrega_ifood m left join ifood_pedidos_api p on p.id_pedido = m.id_pedido
      left join mapa_entrega_despacho dsp on dsp.id_pedido = m.id_pedido
   where m.unidade = p_unidade and m.criado_em > now() - make_interval(hours => h) and m.entrega_por = 'MERCHANT';
  select coalesce(jsonb_agg(jsonb_build_object('motoboy', entregador, 'visto', to_char(visto_em at time zone 'America/Sao_Paulo','HH24:MI'),
           'no_patio', coalesce(no_patio,false), 'dist_m', dist_loja_m, 'na_fila', na_fila) order by entregador), '[]'::jsonb) into g
    from (select distinct on (entregador) * from chegada_presenca
           where unidade = lj->>'nome' and visto_em > now() - interval '15 minutes'
           order by entregador, visto_em desc) x;
  -- 04/12/2026: escala de hoje da loja (motoboy_escala, vem da mensagem de escala), sem depender do TrackEat
  select coalesce(jsonb_agg(jsonb_build_object('nome', nome_na_escala, 'turno', turno,
           'inicio', to_char(inicio,'HH24:MI'), 'fim', to_char(fim,'HH24:MI')) order by turno, inicio, nome_na_escala), '[]'::jsonb) into esc
    from motoboy_escala where unidade = p_unidade and dia = (now() at time zone 'America/Sao_Paulo')::date;
  -- 04/12/2026: GPS do app do motoboy (motoboy_gps_ponto, ponte da frente do app), última posição de cada aparelho nos últimos 15 min, só desta loja
  select coalesce(jsonb_agg(jsonb_build_object('nome', coalesce(x.nome, x.codigo), 'lat', x.lat, 'lng', x.lng,
           'em', to_char(x.registrado_em at time zone 'America/Sao_Paulo','HH24:MI'), 'min', floor(extract(epoch from now()-x.registrado_em)/60)::int, 'bateria', x.bateria)), '[]'::jsonb) into gps
    from (select distinct on (pt.codigo) pt.codigo, ap.nome, pt.lat, pt.lng, pt.registrado_em, pt.bateria
            from motoboy_gps_ponto pt left join motoboy_gps_aparelho ap on ap.codigo = pt.codigo
           where pt.unidade = lj->>'nome' and pt.registrado_em > now() - interval '15 minutes' and pt.lat is not null
           order by pt.codigo, pt.registrado_em desc) x;
  return jsonb_build_object('gps', gps, 'emergencia', emerg, 'pode_mexer', (pode_ver_pessoal() or emerg), 'pode_ligar', pode_ver_pessoal(),
    'emergencia_em', (select to_char(atualizado_em at time zone 'America/Sao_Paulo','DD/MM HH24:MI') from rmb_config where chave='mapa_emergencia'),
    'escala', esc, 'lido_em', to_char(now() at time zone 'America/Sao_Paulo','HH24:MI:SS'), 'unidade', p_unidade,
    'loja', lj, 'robo', sinal, 'pedidos', r, 'motoboys', g);
end $function$;
revoke all on function public.mapa_entrega_ifood_tela(text,int) from public, anon;
grant execute on function public.mapa_entrega_ifood_tela(text,int) to authenticated;

create or replace function public.mapa_entrega_marcar(p_ifood text, p_unidade text, p_acao text, p_motoboy text default null)
returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare v_id uuid; v_quem text := lower(coalesce(auth.jwt()->>'email',''));
begin
  if not mapa_entrega_pode() then raise exception 'sem acesso a esta tela' using errcode='42501'; end if;
  if not (pode_ver_pessoal() or mapa_emergencia_ligado()) then raise exception 'modo emergência desligado: só o Fábio libera' using errcode='42501'; end if;
  select id_pedido into v_id from mapa_entrega_ifood where id_curto = p_ifood and unidade = p_unidade and criado_em > now() - interval '12 hours' order by criado_em desc limit 1;
  if v_id is null then raise exception 'pedido % não encontrado', p_ifood using errcode='22023'; end if;
  if p_acao = 'saiu' then
    if nullif(btrim(coalesce(p_motoboy,'')),'') is null then raise exception 'falta o nome do motoboy' using errcode='22023'; end if;
    insert into mapa_entrega_despacho(id_pedido,motoboy,saiu_em,marcado_por) values (v_id, btrim(p_motoboy), now(), v_quem)
      on conflict (id_pedido) do update set motoboy=excluded.motoboy, saiu_em=now(), entregue_em=null, marcado_por=v_quem, atualizado_em=now();
  elsif p_acao = 'entregue' then
    insert into mapa_entrega_despacho(id_pedido,entregue_em,marcado_por) values (v_id, now(), v_quem)
      on conflict (id_pedido) do update set entregue_em=now(), marcado_por=v_quem, atualizado_em=now();
  elsif p_acao = 'desfazer' then
    delete from mapa_entrega_despacho where id_pedido = v_id;
  else raise exception 'ação inválida: %', p_acao using errcode='22023'; end if;
  return jsonb_build_object('ok', true);
end $function$;
revoke all on function public.mapa_entrega_marcar(text,text,text,text) from public, anon;
grant execute on function public.mapa_entrega_marcar(text,text,text,text) to authenticated;
