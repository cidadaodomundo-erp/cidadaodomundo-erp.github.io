-- =====================================================================
-- KDS DAS COZINHAS · ÁGUA VERDE (29/11/2026)
-- Robô na nuvem do ERP que lê os pedidos do iFood (eventos) e monta a comanda de cada cozinha.
-- Só guarda o que a cozinha precisa: número curto, horários, situação, itens, complementos e observação do item.
-- NÃO guarda: nome, telefone, endereço ou documento do cliente; forma de pagamento; valores.
-- Desfazer: kds-cozinhas-desfazer.sql
-- =====================================================================

-- 1) Comanda da cozinha (uma linha por pedido do iFood das lojas da Água Verde)
create table if not exists public.kds_pedido (
  id_pedido   uuid primary key,
  id_loja     bigint not null,
  id_curto    text,
  criado_em   timestamptz,
  situacao    text,
  linhas      jsonb not null default '[]'::jsonb,
  lido_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists kds_pedido_criado on public.kds_pedido (criado_em desc);
alter table public.kds_pedido enable row level security;

-- 2) Marcações da tela (sacola e PRONTO): quem marcou e quando. Só acrescenta, nunca apaga.
create table if not exists public.kds_toque (
  id         bigserial primary key,
  id_pedido  uuid not null references public.kds_pedido(id_pedido) on delete cascade,
  chave      text not null,
  marcado    boolean not null,
  quem_email text,
  em         timestamptz not null default now()
);
create index if not exists kds_toque_pedido on public.kds_toque (id_pedido, chave, em desc);
alter table public.kds_toque enable row level security;
-- sem policies: a tela só entra pelas funções abaixo (security definer)

-- 3) Classe do item (regra de 28/10, revisada em 31/10)
create or replace function public.kds_norm(t text) returns text language sql immutable as $$
  select regexp_replace(upper(translate(coalesce(t,''),
    'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ',
    'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')), '\s+', ' ', 'g')
$$;

create or replace function public.kds_classe(p_nome text, p_grupo text default null) returns text
language sql immutable as $$
  with x as (select public.kds_norm(p_nome) n, public.kds_norm(p_grupo) g)
  select case
   when n ~ '^!{7,}' or n ~ '^\.{7,}' or n ~ '^(SEM|COM) ' or n ~ '(CHUVA|DIVERSOS)' then 'IGN'
   when n ~ '(GARFO|FACA DESCART|COLHER|TALHER|GUARDANAPO|CANUDO)' then 'TALHER'
   when n ~ '(\+|(^|# ?)(2 MARMITAS|2 BURGERS|2X |COMBO MARMITA)|ESCOLHA (SEU|SUA|O ITEM))' and n !~ '^!COMBO!' then 'CONT'
   when g ~ '(ESCOLHA SUA BEBIDA|VAI COMER NO SECO)' then 'BEBIDA'
   when g ~ 'VAI ENCERRAR SEM FINAL FELIZ' then 'SOBREMESA'
   when g ~ 'MOLHINHO PRA MERGULHAR' then 'MOLHO'
   when n !~ '(AGUA VERDE|^COPO |CANECA)' and (n ~ '^!{4,6} ' or n ~ '\m(REFRI\w*|PEPSI|GUARANA|COCA|SUCOS?|AGUAS?|CHA|MATTE|CHOPP?|CHOPES?|BEER|PILSEN|QUENTAO|CERVEJAS?|LONG NECK|CORONA|BRAHMA|HEINEKEN|LATA|LATINHA|MILK ?SHAKE|SODA|TONICA|SPRITE|FANTA|KUAT|SCHWEPPES|GROWLER|ENERGETICO|LIMONADA|DOSE|H2O)\M' or n ~ '\d+ ?(ML|L|LITROS?)\M') then 'BEBIDA'
   when n ~ '(BROWNIE|BRAWNIE|TORTA ALEMA|CHE+S+E ?CAKE|SALVADOR DALI|ELZA SOARES|RITA LEE|AMY WINEHOUSE|ARETHA FRANKLIN|TIM MAIA|CARL LEWIS|ICE CUBE|SEU JORGE|SOBREMESA|PUDIM|MOUSSE|COOKIE|ACAI|SORVETE|ALFAJOR|BOMBOM|\mBOLO\M)' and n !~ '(BURGU?ER|LANCHE)' then 'SOBREMESA'
   when n ~ '(POTINHO|SACHE|KIT MOLHO|NOT MAYO|CHEIRO VERDE)' then 'MOLHO'
   when n ~ '(^X{3,4} |PORCAO INDIVIDUAL|PORCAO GRANDE|\mLONDON\M|BERLIM|AMSTERDAM|NEW YORK|KENTUCKY|PEQUIM|LAS VEGAS|PORK AND|TIJUANA|RIBS AND FRIES|OLINDA|TILAPIA|NUGGETS|CRINKLE|ALABAMA|COXINHA)' then 'BATATA'
   when g ~ '(MERECE UM PARCEIRO|ESCOLHA SEU ACOMPANHAMENTO)' then 'BATATA'
   when n ~ '(^\.{5} |^ADD |DENTRO DO LANCHE|^(QUEIJO|MUSSARELA|MOZARELA|OVO|TIRAS DE|CEBOLA|02 UNIDADES|BACON|ALFACE)|PAO BRIOCHE)' then 'ADIC'
   when n ~ '(^(MAIONESE|MOLHO)|CHEDDAR CREMOSO|KETCHUP|MOSTARDA)' then 'MOLHO'
   when n ~ '(^!PRATO|^!!BAIXA!!|^##|^#\w+#|MARMITA|^\*|BURGU?ER|CITIZEN|CITZEN|SANDUICHE|LANCHE|\mPF\M|PRATO|CALDO|CANJA|FEIJOADA|COSTEL|^!PECA|^!COMBO!|T-BONE|ALCATRA|JOAO FRANGO|UFO|PARMEGIANA|STROGONOFF|MILANESA|GRELHAD|DESFIAD|\mBIFE\M|KIDS!!|ESTADIO|STADIUM|SILVIO SANTOS|SEVERINO|PEDRO PEDREIRO|ADONIRAN|BEZERRA|AGOSTINHO|PAULO CINTURA|MAHATMA|LISA SIMPSON|CID MOREIRA|ROOTS ROCK|VEGETARIAN DREAMS|VEGLICIOUS)' then 'MAIN'
   when n ~ '(BATATA|FRITAS|ANEIS|ONION|FRANGO CROCANTE|PORCAO|PORCOES|BOLINHO|TORRESMO|PASTEL)' then 'BATATA'
   else 'OUTRO' end
  from x
$$;

-- Cozinha de um item principal (regra de 07/10):
-- Burger = burgers (inclusive veganos), combos de burger, smash, sanduíches e porções.
-- Comida = pratos (inclusive veganos e defumados), combos de pratos, caldos, Famosa e Baixa.
-- Item sem classe: vai pela marca da loja.
create or replace function public.kds_cozinha(p_nome text, p_classe text, p_id_loja bigint) returns text
language sql immutable as $$
  select case
    when p_classe in ('BEBIDA','SOBREMESA','MOLHO','TALHER') then 'sacola'
    when p_classe = 'BATATA' then 'burger'
    when public.kds_norm(p_nome) ~ '(BURGU?ER|LANCHE|SANDUICHE|SMASH|CITIZEN|CITZEN|\mUFO\M|CHEESE)' then 'burger'
    when p_classe = 'MAIN' then 'comida'
    when p_id_loja in (1129620, 206853, 1569200) then 'burger'
    else 'comida' end
$$;

-- 4) Monta as linhas da comanda a partir do detalhe do pedido do iFood (só itens; nada do cliente)
--    Combo (ou item de "escolha sua..."): cada escolha vira linha própria; bebida, molho e sobremesa vão para a SACOLA.
--    Porção pedida como adicional de um prato/lanche sai da cozinha do burger, como linha separada.
create or replace function public.kds_montar_linhas(p_itens jsonb, p_id_loja bigint) returns jsonb
language plpgsql immutable as $$
declare
  it jsonb; op jsonb; cu jsonb; v_out jsonb := '[]'::jsonb; v_depois jsonb; v_cl text; v_ocl text; v_extras jsonb; v_k int := 0;
  v_q numeric; v_oq numeric; v_combo boolean; v_principal int; v_obs text;
begin
  for it in select * from jsonb_array_elements(coalesce(p_itens,'[]'::jsonb)) loop
    v_q := coalesce((it->>'quantity')::numeric, 1);
    v_cl := public.kds_classe(it->>'name');
    v_obs := coalesce(it->>'observations','');
    v_combo := v_cl = 'CONT' or public.kds_norm(it->>'name') ~ 'COMBO'
      or exists (select 1 from jsonb_array_elements(coalesce(it->'options','[]'::jsonb)) o
                  where public.kds_norm(o->>'groupName') ~ '^(ESCOLHA|SELECIONE)'
                    and public.kds_classe(o->>'name', o->>'groupName') in ('MAIN','BATATA'));
    v_extras := '[]'::jsonb; v_depois := '[]'::jsonb; v_principal := null;
    if not v_combo and v_cl <> 'IGN' then
      v_k := v_k + 1; v_principal := jsonb_array_length(v_out);
      v_out := v_out || jsonb_build_object('k','L'||v_k,'q',v_q,'nome',it->>'name','cz',public.kds_cozinha(it->>'name', v_cl, p_id_loja),
                 'classe',v_cl,'de','','extras','[]'::jsonb,'obs',v_obs);
    end if;
    for op in select * from jsonb_array_elements(coalesce(it->'options','[]'::jsonb)) loop
      v_oq := v_q * coalesce((op->>'quantity')::numeric, 1);
      v_ocl := public.kds_classe(op->>'name', op->>'groupName');
      if v_ocl in ('BEBIDA','SOBREMESA','MOLHO','TALHER') then
        v_k := v_k + 1;
        v_depois := v_depois || jsonb_build_object('k','L'||v_k,'q',v_oq,'nome',op->>'name','cz','sacola','classe',v_ocl,
                   'de', case when v_combo then 'veio no combo' else 'veio junto de '||(it->>'name') end, 'extras','[]'::jsonb,'obs','');
      elsif v_combo and v_ocl in ('MAIN','BATATA','OUTRO') then
        v_k := v_k + 1;
        if v_principal is null then v_principal := jsonb_array_length(v_out); end if;
        v_out := v_out || jsonb_build_object('k','L'||v_k,'q',v_oq,'nome',op->>'name','cz',public.kds_cozinha(op->>'name', v_ocl, p_id_loja),
                   'classe',v_ocl,'de','veio no combo','extras','[]'::jsonb,'obs','');
      elsif v_ocl = 'BATATA' then
        v_k := v_k + 1;
        v_depois := v_depois || jsonb_build_object('k','L'||v_k,'q',v_oq,'nome',op->>'name','cz','burger','classe',v_ocl,
                   'de','adicional de '||(it->>'name'),'extras',
                   jsonb_build_array(jsonb_build_object('t','adicional','pago', coalesce((op->>'price')::numeric,0) > 0)),'obs','');
      elsif v_ocl <> 'IGN' then
        v_extras := v_extras || jsonb_build_object('t', case when v_oq > 1 then v_oq::int||'x ' else '' end || (op->>'name'),
                      'pago', coalesce((op->>'price')::numeric, 0) > 0);
      end if;
      for cu in select * from jsonb_array_elements(coalesce(op->'customizations','[]'::jsonb)) loop
        if public.kds_classe(cu->>'name', cu->>'groupName') <> 'IGN' then
          v_extras := v_extras || jsonb_build_object('t', cu->>'name', 'pago', coalesce((cu->>'price')::numeric,0) > 0);
        end if;
      end loop;
    end loop;
    -- complementos e observação ficam no principal do item (no combo, no primeiro principal)
    if v_principal is not null then
      v_out := jsonb_set(v_out, array[v_principal::text,'extras'], (v_out->v_principal->'extras') || v_extras);
      if v_combo and v_obs <> '' then v_out := jsonb_set(v_out, array[v_principal::text,'obs'], to_jsonb(v_obs)); end if;
    elsif jsonb_array_length(v_extras) > 0 or v_obs <> '' then
      v_k := v_k + 1;
      v_out := v_out || jsonb_build_object('k','L'||v_k,'q',v_q,'nome',it->>'name','cz',public.kds_cozinha(it->>'name','OUTRO',p_id_loja),
                 'classe',v_cl,'de','','extras',v_extras,'obs',v_obs);
    end if;
    v_out := v_out || v_depois;
  end loop;
  return v_out;
end $$;

-- 5) Robô: lê os eventos do iFood, grava a situação em ifood_pedidos_api (campos ev_*), monta a comanda
--    das lojas da Água Verde e confirma o recebimento dos eventos (acknowledgment).
create or replace function public.kds_ifood_ler() returns text
language plpgsql security definer set search_path to 'pg_catalog','public' as $$
declare
  v_tok text; v_resp record; v_evs jsonb; v_o record; v_det jsonb; v_loja bigint; v_ack jsonb;
  v_inicio timestamptz := clock_timestamp(); v_novos int := 0; v_atu int := 0; v_erro int := 0; v_msg text := '';
begin
  if not pg_try_advisory_xact_lock(hashtext('kds-ifood')) then return 'pulado: leitura anterior rodando'; end if;
  -- trava: se o vigia do PC voltar a ler eventos, este robô para (dois leitores dividiriam os eventos)
  if exists (select 1 from ifood_vigia_pulso where coalesce(modo,'') <> 'status' and desligado_em is null
              and atualizado_em > now() - interval '10 minutes') then
    insert into robo_sinal(robo,nome,grupo,maquina,status,texto,ultimo_sinal,tolerancia_seg)
    values ('kds-ifood','Leitor de pedidos do KDS','iFood','nuvem do ERP','falha','parado: o vigia do PC está lendo eventos',now(),180)
    on conflict (robo) do update set status='falha', texto=excluded.texto, ultimo_sinal=now();
    return 'pulado: vigia do PC lendo eventos';
  end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','15000');
  select token into v_tok from ifood_token_cache where app='operacao' and expira_em > now() + interval '5 minutes';
  if v_tok is null then
    select (extensions.http_post('https://merchant-api.ifood.com.br/authentication/v1.0/oauth/token',
       'grantType=client_credentials&clientId='||trim((select decrypted_secret from vault.decrypted_secrets where name='ifood_operacao_client_id'))
       ||'&clientSecret='||trim((select decrypted_secret from vault.decrypted_secrets where name='ifood_operacao_client_secret')),
       'application/x-www-form-urlencoded')).content::jsonb->>'accessToken' into v_tok;
    if v_tok is null then
      insert into robo_sinal(robo,nome,grupo,maquina,status,texto,ultimo_sinal,tolerancia_seg)
      values ('kds-ifood','Leitor de pedidos do KDS','iFood','nuvem do ERP','falha','iFood recusou a chave (login)',now(),180)
      on conflict (robo) do update set status='falha', texto=excluded.texto, ultimo_sinal=now();
      return 'FALHA login';
    end if;
    insert into ifood_token_cache values ('operacao', v_tok, now() + interval '5 hours')
      on conflict (app) do update set token = excluded.token, expira_em = excluded.expira_em;
  end if;

  select * into v_resp from extensions.http(('GET','https://merchant-api.ifood.com.br/events/v1.0/events:polling?excludeHeartbeat=true',
     array[extensions.http_header('Authorization','Bearer '||v_tok)],null,null)::extensions.http_request);
  if v_resp.status = 204 then
    insert into robo_sinal(robo,nome,grupo,maquina,status,texto,ultimo_sinal,tolerancia_seg)
    values ('kds-ifood','Leitor de pedidos do KDS','iFood','nuvem do ERP','ok','sem pedido novo',now(),180)
    on conflict (robo) do update set status='ok', texto=excluded.texto, ultimo_sinal=now();
    return 'OK 0 eventos';
  elsif v_resp.status <> 200 then
    if v_resp.status = 401 then delete from ifood_token_cache where app='operacao'; end if;
    insert into robo_sinal(robo,nome,grupo,maquina,status,texto,ultimo_sinal,tolerancia_seg)
    values ('kds-ifood','Leitor de pedidos do KDS','iFood','nuvem do ERP','falha','iFood respondeu '||v_resp.status,now(),180)
    on conflict (robo) do update set status='falha', texto=excluded.texto, ultimo_sinal=now();
    return 'FALHA eventos '||v_resp.status;
  end if;
  v_evs := v_resp.content::jsonb;

  for v_o in
    select e->>'orderId' oid, (array_agg(e->>'merchantId'))[1] mid,
           max((e->>'createdAt')::timestamptz) ult,
           max((e->>'createdAt')::timestamptz) filter (where e->>'fullCode'='CONFIRMED') conf,
           max((e->>'createdAt')::timestamptz) filter (where e->>'fullCode' in ('PREPARATION_STARTED','START_PREPARATION')) prep,
           max((e->>'createdAt')::timestamptz) filter (where e->>'fullCode'='READY_TO_PICKUP') pronto,
           max((e->>'createdAt')::timestamptz) filter (where e->>'fullCode'='DISPATCHED') desp,
           max((e->>'createdAt')::timestamptz) filter (where e->>'fullCode'='CONCLUDED') conc,
           max((e->>'createdAt')::timestamptz) filter (where e->>'fullCode'='CANCELLED') canc,
           case when bool_or(e->>'fullCode'='CANCELLED') then 'CANCELLED'
                when bool_or(e->>'fullCode'='CONCLUDED') then 'CONCLUDED'
                when bool_or(e->>'fullCode'='DISPATCHED') then 'DISPATCHED'
                when bool_or(e->>'fullCode'='READY_TO_PICKUP') then 'READY_TO_PICKUP'
                when bool_or(e->>'fullCode'='CONFIRMED') then 'CONFIRMED'
                else 'PLACED' end st,
           jsonb_agg(jsonb_build_object('code',e->>'fullCode','em',e->>'createdAt') order by e->>'createdAt') evs
      from jsonb_array_elements(v_evs) e
     where e->>'orderId' is not null
     group by e->>'orderId'
  loop
    begin
      select id_loja into v_loja from dim_lojas where id_merchant_ifood::text = v_o.mid and gestao = 'propria' limit 1;
      if v_loja is null then continue; end if;   -- loja de terceiros: não grava nada
      if exists (select 1 from ifood_pedidos_api where id_pedido = v_o.oid::uuid) then
        update ifood_pedidos_api set
           ev_situacao = v_o.st, ev_situacao_em = v_o.ult, ev_atualizado_em = now(),
           ev_confirmado_em = coalesce(ev_confirmado_em, v_o.conf), ev_preparo_em = coalesce(ev_preparo_em, v_o.prep),
           ev_pronto_em = coalesce(ev_pronto_em, v_o.pronto), ev_despachado_em = coalesce(ev_despachado_em, v_o.desp),
           ev_concluido_em = coalesce(ev_concluido_em, v_o.conc), ev_cancelado_em = coalesce(ev_cancelado_em, v_o.canc),
           ev_eventos = coalesce(ev_eventos,'[]'::jsonb) || v_o.evs
         where id_pedido = v_o.oid::uuid;
        v_atu := v_atu + 1;
      else
        v_det := null;
      end if;
      -- comanda só para as lojas da Água Verde
      if exists (select 1 from dim_lojas where id_loja = v_loja and unidade = 'AGUA VERDE') then
        if not exists (select 1 from kds_pedido where id_pedido = v_o.oid::uuid) then
          select (extensions.http(('GET','https://merchant-api.ifood.com.br/order/v1.0/orders/'||v_o.oid,
             array[extensions.http_header('Authorization','Bearer '||v_tok)],null,null)::extensions.http_request)).content::jsonb into v_det;
          if v_det->>'id' is null then raise exception 'detalhe nao veio: %', left(v_det::text,100); end if;
          insert into kds_pedido(id_pedido, id_loja, id_curto, criado_em, situacao, linhas)
          values (v_o.oid::uuid, v_loja, v_det->>'displayId', (v_det->>'createdAt')::timestamptz, v_o.st,
                  public.kds_montar_linhas(v_det->'items', v_loja))
          on conflict (id_pedido) do nothing;
          v_novos := v_novos + 1;
        else
          update kds_pedido set situacao = v_o.st, atualizado_em = now()
           where id_pedido = v_o.oid::uuid and situacao is distinct from v_o.st and situacao not in ('CANCELLED','CONCLUDED');
        end if;
      end if;
      -- pedido que ainda não está em ifood_pedidos_api: só a situação (o resto vem do import de sempre)
      if not exists (select 1 from ifood_pedidos_api where id_pedido = v_o.oid::uuid) then
        insert into ifood_pedidos_api(id_pedido, id_curto, id_loja, merchant, data, criado_em, status, sem_detalhe,
             ev_visto_em, ev_atualizado_em, ev_situacao, ev_situacao_em, ev_confirmado_em, ev_preparo_em, ev_pronto_em,
             ev_despachado_em, ev_concluido_em, ev_cancelado_em, ev_eventos)
        select v_o.oid::uuid, k.id_curto, v_loja, v_o.mid::uuid, (k.criado_em at time zone 'America/Sao_Paulo')::date, k.criado_em,
             v_o.st, true, now(), now(), v_o.st, v_o.ult, v_o.conf, v_o.prep, v_o.pronto, v_o.desp, v_o.conc, v_o.canc, v_o.evs
          from kds_pedido k where k.id_pedido = v_o.oid::uuid
        on conflict (id_pedido) do nothing;
      end if;
    exception when others then
      v_erro := v_erro + 1; v_msg := left(sqlerrm, 150);
    end;
  end loop;

  -- confirma o recebimento de todos os eventos lidos (senão o iFood manda de novo)
  select jsonb_agg(jsonb_build_object('id', e->>'id')) into v_ack from jsonb_array_elements(v_evs) e where e->>'id' is not null;
  if v_ack is not null and v_erro = 0 then
    perform extensions.http(('POST','https://merchant-api.ifood.com.br/events/v1.0/events/acknowledgment',
       array[extensions.http_header('Authorization','Bearer '||v_tok)],'application/json', v_ack::text)::extensions.http_request);
  end if;

  insert into robo_sinal(robo,nome,grupo,maquina,status,texto,ultimo_sinal,tolerancia_seg)
  values ('kds-ifood','Leitor de pedidos do KDS','iFood','nuvem do ERP', case when v_erro = 0 then 'ok' else 'falha' end,
          jsonb_array_length(v_evs)||' eventos, '||v_novos||' comandas novas'||case when v_erro>0 then ', erro: '||v_msg else '' end, now(), 180)
  on conflict (robo) do update set status=excluded.status, texto=excluded.texto, ultimo_sinal=now();
  if v_erro > 0 or v_novos > 0 then
    insert into rotinas_execucao(rotina, inicio, fim, status, resumo)
    values ('kds-ifood', v_inicio, clock_timestamp(), case when v_erro = 0 then 'OK' else 'PARCIAL' end,
            jsonb_array_length(v_evs)||' eventos, '||v_novos||' comandas novas, '||v_atu||' atualizados, '||v_erro||' erros '||v_msg);
  end if;
  return 'OK '||v_novos||' novos '||v_atu||' atu '||v_erro||' erros';
end $$;
revoke all on function public.kds_ifood_ler() from public, anon, authenticated;
revoke all on function public.kds_montar_linhas(jsonb,bigint) from anon;

-- 5b) Carga de teste: monta a comanda dos pedidos já recebidos nas últimas horas (sem ler eventos, sem confirmar nada).
--     Serve para ver a tela com pedidos de verdade antes de ligar o robô. Só roda pelo banco (não pela tela).
create or replace function public.kds_carregar_recentes(p_horas int default 2) returns text
language plpgsql security definer set search_path to 'pg_catalog','public' as $$
declare v_tok text; r record; v_det jsonb; v_n int := 0;
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','15000');
  select (extensions.http_post('https://merchant-api.ifood.com.br/authentication/v1.0/oauth/token',
     'grantType=client_credentials&clientId='||trim((select decrypted_secret from vault.decrypted_secrets where name='ifood_operacao_client_id'))
     ||'&clientSecret='||trim((select decrypted_secret from vault.decrypted_secrets where name='ifood_operacao_client_secret')),
     'application/x-www-form-urlencoded')).content::jsonb->>'accessToken' into v_tok;
  if v_tok is null then return 'FALHA login'; end if;
  for r in select p.id_pedido, p.id_loja, p.status from ifood_pedidos_api p join dim_lojas l using (id_loja)
            where l.unidade = 'AGUA VERDE' and l.gestao = 'propria' and p.criado_em > now() - make_interval(hours => p_horas)
              and not exists (select 1 from kds_pedido k where k.id_pedido = p.id_pedido) loop
    select (extensions.http(('GET','https://merchant-api.ifood.com.br/order/v1.0/orders/'||r.id_pedido,
       array[extensions.http_header('Authorization','Bearer '||v_tok)],null,null)::extensions.http_request)).content::jsonb into v_det;
    continue when v_det->>'id' is null;
    insert into kds_pedido(id_pedido, id_loja, id_curto, criado_em, situacao, linhas)
    values (r.id_pedido, r.id_loja, v_det->>'displayId', (v_det->>'createdAt')::timestamptz, 'TESTE',
            public.kds_montar_linhas(v_det->'items', r.id_loja))
    on conflict (id_pedido) do nothing;
    v_n := v_n + 1;
  end loop;
  return v_n || ' comandas de teste';
end $$;
revoke all on function public.kds_carregar_recentes(int) from public, anon, authenticated;

-- 6) Portas da tela (só quem tem o módulo "kds" ou é dono)
create or replace function public.kds_pode() returns boolean language sql stable security definer set search_path to 'public' as $$
  select auth.uid() is not null and (coalesce(tr_meu_papel(),'') = 'DONO' or eh_dono()
         or 'kds' = any(coalesce(meus_modulos(), '{}'::text[])))
$$;

create or replace function public.kds_tela() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.kds_pode() then raise exception 'sem acesso ao KDS'; end if;
  return jsonb_build_object(
    'agora', now(),
    'robo', (select jsonb_build_object('status',status,'texto',texto,'ultimo_sinal',ultimo_sinal) from robo_sinal where robo='kds-ifood'),
    'pedidos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', k.id_pedido, 'num', k.id_curto, 'loja', l.nome_loja, 'criado_em', k.criado_em, 'situacao', k.situacao,
               'linhas', k.linhas,
               'marcas', coalesce((select jsonb_object_agg(t.chave, t.marcado) from (
                           select distinct on (chave) chave, marcado from kds_toque where id_pedido = k.id_pedido order by chave, em desc) t), '{}'::jsonb))
             order by k.criado_em)
        from kds_pedido k join dim_lojas l on l.id_loja = k.id_loja
       where k.criado_em > now() - interval '4 hours'
         and coalesce(k.situacao,'') not in ('CANCELLED','CONCLUDED','DISPATCHED')), '[]'::jsonb));
end $$;

create or replace function public.kds_marcar(p_id uuid, p_chave text, p_marcado boolean) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_linhas jsonb; v_cz text; v_falta int;
begin
  if not public.kds_pode() then raise exception 'sem acesso ao KDS'; end if;
  select linhas into v_linhas from kds_pedido where id_pedido = p_id;
  if v_linhas is null then raise exception 'pedido não encontrado'; end if;
  if p_chave like 'pronto:%' then
    v_cz := split_part(p_chave, ':', 2);
    if v_cz not in ('burger','comida') then raise exception 'cozinha inválida'; end if;
    -- PRONTO só depois de toda a sacola marcada (a sacola fica com a cozinha do burger quando o pedido é dividido)
    if p_marcado and (v_cz = 'burger' or not exists (select 1 from jsonb_array_elements(v_linhas) l where l->>'cz'='burger')) then
      select count(*) into v_falta from jsonb_array_elements(v_linhas) l
       where l->>'cz' = 'sacola'
         and coalesce((select t.marcado from kds_toque t where t.id_pedido = p_id and t.chave = l->>'k' order by t.em desc limit 1), false) = false;
      if v_falta > 0 then raise exception 'falta marcar % item(ns) da sacola', v_falta; end if;
    end if;
  elsif not exists (select 1 from jsonb_array_elements(v_linhas) l where l->>'k' = p_chave) then
    raise exception 'item não encontrado';
  end if;
  insert into kds_toque(id_pedido, chave, marcado, quem_email) values (p_id, p_chave, p_marcado, auth.jwt()->>'email');
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.kds_tela(), public.kds_marcar(uuid,text,boolean), public.kds_pode() to authenticated;
revoke execute on function public.kds_tela(), public.kds_marcar(uuid,text,boolean) from anon;

-- 7) Ligar o robô (só depois de aprovado): a cada 30 segundos
-- select cron.schedule('kds-ifood', '30 seconds', $$set statement_timeout='25s'; select public.kds_ifood_ler()$$);
-- Limpeza: comandas com mais de 30 dias
-- select cron.schedule('kds-limpar', '40 7 * * *', $$delete from public.kds_pedido where criado_em < now() - interval '30 days'$$);
