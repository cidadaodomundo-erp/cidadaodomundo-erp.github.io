-- 04/12/2026 ERP (rtmgzsikwglsvpopbfbw). Mapa de Pedidos SEM TrackEat. Ok do Fábio 03/12 18h27 ("Pode as duas").
-- Robô separado do KDS: só LÊ ifood_pedidos_api e pede o detalhe ao iFood. Só primeiro nome. Apaga em 30 dias.
create table if not exists public.mapa_entrega_ifood (
  id_pedido uuid primary key, id_loja bigint not null, id_curto text, unidade text, marca text, entrega_por text,
  cliente text, endereco text, bairro text, lat double precision, lng double precision,
  prometido_em timestamptz, criado_em timestamptz, itens int, lido_em timestamptz not null default now());
create index if not exists mapa_entrega_ifood_criado on public.mapa_entrega_ifood (unidade, criado_em desc);
alter table public.mapa_entrega_ifood enable row level security;
revoke all on public.mapa_entrega_ifood from anon, authenticated;

create or replace function public.mapa_entrega_ifood_ler()
returns text language plpgsql security definer set search_path to 'pg_catalog','public'
as $function$
declare v_tok text; v_det jsonb; r record; v_n int := 0; v_err int := 0; v_ult text := '';
begin
  if not pg_try_advisory_xact_lock(hashtext('mapa-entrega-ifood')) then return 'pulado: leitura anterior rodando'; end if;
  delete from mapa_entrega_ifood where criado_em < now() - interval '30 days';
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','10000');
  select token into v_tok from ifood_token_cache where app='mapa_entrega' and expira_em > now() + interval '5 minutes';
  if v_tok is null then
    select (extensions.http_post('https://merchant-api.ifood.com.br/authentication/v1.0/oauth/token',
       'grantType=client_credentials&clientId='||trim((select decrypted_secret from vault.decrypted_secrets where name='ifood_operacao_client_id'))
       ||'&clientSecret='||trim((select decrypted_secret from vault.decrypted_secrets where name='ifood_operacao_client_secret')),
       'application/x-www-form-urlencoded')).content::jsonb->>'accessToken' into v_tok;
    if v_tok is null then
      insert into robo_sinal(robo,nome,grupo,maquina,status,texto,ultimo_sinal,tolerancia_seg)
      values ('mapa-entrega-ifood','Mapa de Pedidos: endereço do iFood','iFood','nuvem do ERP','falha','iFood recusou a chave (login)',now(),300)
      on conflict (robo) do update set status='falha', texto=excluded.texto, ultimo_sinal=now();
      return 'FALHA login';
    end if;
    insert into ifood_token_cache values ('mapa_entrega', v_tok, now() + interval '5 hours')
      on conflict (app) do update set token = excluded.token, expira_em = excluded.expira_em;
  end if;
  for r in
    select p.id_pedido, p.id_loja, p.id_curto, p.criado_em, l.unidade, l.nome_loja
      from ifood_pedidos_api p join dim_lojas l on l.id_loja = p.id_loja and l.gestao = 'propria'
     where p.criado_em > now() - interval '3 hours' and l.unidade in ('AGUA VERDE','AHU','SÃO BRAZ')
       and not exists (select 1 from mapa_entrega_ifood m where m.id_pedido = p.id_pedido)
     order by p.criado_em desc limit 25
  loop
    begin
      select (extensions.http(('GET','https://merchant-api.ifood.com.br/order/v1.0/orders/'||r.id_pedido,
         array[extensions.http_header('Authorization','Bearer '||v_tok)],null,null)::extensions.http_request)).content::jsonb into v_det;
      if v_det->>'id' is null then raise exception 'detalhe nao veio: %', left(coalesce(v_det::text,'(vazio)'),80); end if;
      insert into mapa_entrega_ifood(id_pedido,id_loja,id_curto,unidade,marca,entrega_por,cliente,endereco,bairro,lat,lng,prometido_em,criado_em,itens)
      values (r.id_pedido, r.id_loja, r.id_curto, r.unidade, r.nome_loja,
        coalesce(v_det->'delivery'->>'deliveredBy', v_det->>'orderType'),
        split_part(btrim(v_det->'customer'->>'name'),' ',1),
        concat_ws(', ', v_det->'delivery'->'deliveryAddress'->>'streetName', v_det->'delivery'->'deliveryAddress'->>'streetNumber')
          || coalesce(' - Compl: '||nullif(v_det->'delivery'->'deliveryAddress'->>'complement',''),''),
        v_det->'delivery'->'deliveryAddress'->>'neighborhood',
        (v_det->'delivery'->'deliveryAddress'->'coordinates'->>'latitude')::float8,
        (v_det->'delivery'->'deliveryAddress'->'coordinates'->>'longitude')::float8,
        (v_det->'delivery'->>'deliveryDateTime')::timestamptz, r.criado_em, coalesce(jsonb_array_length(v_det->'items'),0))
      on conflict (id_pedido) do nothing;
      v_n := v_n + 1;
    exception when others then v_err := v_err + 1; v_ult := left(sqlerrm,120);
    end;
  end loop;
  insert into robo_sinal(robo,nome,grupo,maquina,status,texto,ultimo_sinal,tolerancia_seg)
  values ('mapa-entrega-ifood','Mapa de Pedidos: endereço do iFood','iFood','nuvem do ERP',
          case when v_err > 0 and v_n = 0 then 'falha' else 'ok' end,
          v_n||' pedido(s) novo(s)'||case when v_err>0 then ', '||v_err||' erro(s): '||v_ult else '' end, now(), 300)
  on conflict (robo) do update set status=excluded.status, texto=excluded.texto, ultimo_sinal=now();
  return 'OK '||v_n||' novos, '||v_err||' erros';
end $function$;
revoke all on function public.mapa_entrega_ifood_ler() from public, anon, authenticated;

-- 04/12/2026 14h30 (Fábio: "quero sim"): botões "Saiu com fulano" e "Entregue" no mapa, sem GPS. Reserva para quando o TrackEat cair.
create table if not exists public.mapa_entrega_despacho (
  id_pedido uuid primary key references public.mapa_entrega_ifood(id_pedido) on delete cascade,
  motoboy text, saiu_em timestamptz, entregue_em timestamptz,
  marcado_por text, atualizado_em timestamptz not null default now());
alter table public.mapa_entrega_despacho enable row level security;
revoke all on public.mapa_entrega_despacho from anon, authenticated;


-- Leitura da tela (só quem vê pessoal: donos e Hellen, mesma regra do GPS dos motoboys)
create or replace function public.mapa_entrega_ifood_tela(p_unidade text default 'AGUA VERDE', p_horas int default 3)
returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare h int := least(greatest(coalesce(p_horas,3),1),12); r jsonb; g jsonb; lj jsonb; sinal jsonb;
begin
  if not pode_ver_pessoal() then raise exception 'sem acesso a esta tela' using errcode='42501'; end if;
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
  return jsonb_build_object('lido_em', to_char(now() at time zone 'America/Sao_Paulo','HH24:MI:SS'), 'unidade', p_unidade,
    'loja', lj, 'robo', sinal, 'pedidos', r, 'motoboys', g);
end $function$;
revoke all on function public.mapa_entrega_ifood_tela(text,int) from public, anon;
grant execute on function public.mapa_entrega_ifood_tela(text,int) to authenticated;

select cron.schedule('mapa-entrega-ifood', '* * * * *', $$set statement_timeout='50s'; select public.mapa_entrega_ifood_ler()$$);


create or replace function public.mapa_entrega_marcar(p_ifood text, p_unidade text, p_acao text, p_motoboy text default null)
returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare v_id uuid; v_quem text := lower(coalesce(auth.jwt()->>'email',''));
begin
  if not pode_ver_pessoal() then raise exception 'sem acesso a esta tela' using errcode='42501'; end if;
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
