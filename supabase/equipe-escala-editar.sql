-- 12/12/2026 (Fábio): "quando eu clicar em qualquer campo desse aqui, eu possa editar ele, mudar o nome, colocar outro nome, deletar, incluir".
-- A Escala da equipe passa a ser editável na tela. A planilha vira o ponto de partida: o que for mexido na tela fica guardado.
--   * equipe_escala ganha origem ('planilha' | 'tela'), editado_por e editado_em.
--   * apagar tira a linha da escala e guarda uma cópia em equipe_escala_apagada (dá para devolver). Apagar de verdade para o
--     ponto (rh_ponto_espelho_calc) e o aviso das taxas não enxergarem a pessoa tirada.
--   * ordem vira numeric para incluir uma linha logo abaixo de outra (ordem + 0,01) sem renumerar a planilha.
--   * equipe_escala_editar(p_acao, p_id, p_dados): alterar | incluir | apagar, só para quem já anota buracos (pode_ver_pessoal ou operacional).
--   * equipe_escala_ler devolve origem/editado_por/editado_em.
--   * freela_taxas_turno (aviso do fim do turno no grupo RH) também lista quem foi posto na tela numa linha amarela (taxa).
-- REGRA DO RECARREGAMENTO DA PLANILHA (quem recarregar tem que seguir):
--   apagar só linhas com origem = 'planilha', editado_em is null e sem anotação em equipe_escala_pedido;
--   ao inserir a planilha, pular (dia, ordem) que já existam entre as linhas mantidas. Assim nada do que foi feito na tela se perde.
-- Desfazer: drop function equipe_escala_editar(text,bigint,jsonb); restaurar equipe_escala_ler (09/12) e freela_taxas_turno (12/12);
--           drop table equipe_escala_apagada; alter table equipe_escala drop column origem, drop column editado_por, drop column editado_em;
--           alter table equipe_escala alter column ordem type integer using round(ordem)::int;

alter table public.equipe_escala alter column ordem type numeric(12,6);
alter table public.equipe_escala add column if not exists origem text not null default 'planilha';
alter table public.equipe_escala add column if not exists editado_por text;
alter table public.equipe_escala add column if not exists editado_em timestamptz;
create table if not exists public.equipe_escala_apagada (id bigint primary key, linha jsonb not null, pedido jsonb, apagado_por text, apagado_em timestamptz not null default now());
alter table public.equipe_escala_apagada enable row level security;
revoke all on public.equipe_escala_apagada from anon, authenticated;

create or replace function public.equipe_escala_ler(p_ini date default null, p_dias integer default 7)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
-- 12/12/2026: devolve origem e quem editou (tela editável). 09/12/2026: também o operacional (Rita), sem valores.
declare v_ini date; v_dias int;
begin
  if not (coalesce(public.pode_ver_pessoal(), false) or coalesce(public.tr_eh_operacional(), false)) then raise exception 'Sem permissao para ver a escala da equipe' using errcode='42501'; end if;
  v_ini := coalesce(p_ini, (now() at time zone 'America/Sao_Paulo')::date);
  v_dias := least(greatest(coalesce(p_dias,7),1),31);
  return jsonb_build_object('ini', v_ini, 'fim', v_ini + v_dias - 1,
    'hoje', (now() at time zone 'America/Sao_Paulo')::date,
    'carregado_em', (select max(carregado_em) from equipe_escala where ordem is not null and origem = 'planilha'),
    'ultimo_dia', (select max(dia) from equipe_escala where ordem is not null),
    'linhas', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'dia', e.dia, 'ordem', e.ordem, 'tipo', e.tipo, 'turno', e.turno, 'setor', e.setor, 'funcao', e.funcao, 'nome', e.nome,
        'inicio', to_char(e.inicio,'FMHH24:MI'), 'int_ini', to_char(e.int_ini,'FMHH24:MI'), 'int_fim', to_char(e.int_fim,'FMHH24:MI'),
        'fim', to_char(e.fim,'FMHH24:MI'), 'carga', e.carga, 'obs', e.obs, 'buraco', e.buraco,
        'cf', e.cor_funcao, 'cn', e.cor_nome, 'ch', e.cor_hora, 'fc', e.cor_fonte,
        'origem', e.origem, 'editado_por', e.editado_por, 'editado_em', e.editado_em,
        'pedido', case when p.escala_id is null then null else jsonb_build_object('status', p.status, 'quem', p.quem, 'canal', p.canal, 'obs', p.obs, 'feito_por', p.feito_por, 'feito_em', p.feito_em) end)
        order by e.dia, e.ordem, e.id)
      from equipe_escala e left join equipe_escala_pedido p on p.escala_id = e.id
      where e.ordem is not null and e.dia between v_ini and v_ini + v_dias - 1), '[]'::jsonb));
end $function$;

create or replace function public.equipe_escala_editar(p_acao text, p_id bigint, p_dados jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
-- 12/12/2026 (Fábio): editar a escala na tela. alterar = muda nome/função/horários/obs da linha; incluir = nova pessoa logo abaixo
-- da linha p_id (mesmo dia, turno e setor); apagar = esconde a linha. Não manda mensagem para ninguém.
declare
  r equipe_escala%rowtype; v_quem text := coalesce(auth.jwt()->>'email','?');
  v_nome text; v_bur boolean; v_ini time; v_ii time; v_if time; v_fim time; v_carga text; v_min int; v_ord numeric; v_novo bigint;
  function_hm constant text := '^([01]?[0-9]|2[0-3]):[0-5][0-9]$';
begin
  if not (coalesce(public.pode_ver_pessoal(), false) or coalesce(public.tr_eh_operacional(), false)) then raise exception 'Sem permissao' using errcode='42501'; end if;
  if p_acao not in ('alterar','incluir','apagar') then raise exception 'acao invalida' using errcode='22023'; end if;
  select * into r from equipe_escala where id = p_id and ordem is not null;
  if not found then raise exception 'linha nao encontrada' using errcode='22023'; end if;
  if p_acao <> 'incluir' and r.tipo <> 'linha' then raise exception 'so linhas de pessoa podem ser editadas' using errcode='22023'; end if;

  if p_acao = 'apagar' then
    insert into equipe_escala_apagada (id, linha, pedido, apagado_por)
      select e.id, to_jsonb(e), (select to_jsonb(p) from equipe_escala_pedido p where p.escala_id = e.id), v_quem from equipe_escala e where e.id = p_id
      on conflict (id) do nothing;
    delete from equipe_escala_pedido where escala_id = p_id;
    delete from equipe_escala where id = p_id;
    return jsonb_build_object('ok', true);
  end if;

  p_dados := coalesce(p_dados, '{}'::jsonb);
  foreach v_nome in array array['inicio','int_ini','int_fim','fim'] loop
    if nullif(btrim(coalesce(p_dados->>v_nome,'')),'') is not null and (p_dados->>v_nome) !~ function_hm then
      raise exception 'horario invalido em %', v_nome using errcode='22023';
    end if;
  end loop;
  v_nome := nullif(btrim(translate(left(coalesce(p_dados->>'nome',''),60), '%_', '')),'');
  v_bur := v_nome is null or upper(v_nome) in ('TAXA','EM ABERTO');
  v_ini := nullif(btrim(coalesce(p_dados->>'inicio','')),'')::time;
  v_ii  := nullif(btrim(coalesce(p_dados->>'int_ini','')),'')::time;
  v_if  := nullif(btrim(coalesce(p_dados->>'int_fim','')),'')::time;
  v_fim := nullif(btrim(coalesce(p_dados->>'fim','')),'')::time;
  if v_ini is not null and v_fim is not null then
    v_min := ((extract(epoch from v_fim - v_ini)::int / 60) + 1440) % 1440;
    if v_ii is not null and v_if is not null then v_min := v_min - (((extract(epoch from v_if - v_ii)::int / 60) + 1440) % 1440); end if;
    v_min := greatest(v_min, 0);
    v_carga := lpad((v_min / 60)::text, 2, '0') || ':' || lpad((v_min % 60)::text, 2, '0');
  end if;

  if p_acao = 'alterar' then
    update equipe_escala set
      nome = v_nome,
      funcao = coalesce(nullif(btrim(left(coalesce(p_dados->>'funcao',''),40)),''), funcao),
      inicio = v_ini, int_ini = v_ii, int_fim = v_if, fim = v_fim, carga = v_carga,
      obs = nullif(btrim(left(coalesce(p_dados->>'obs',''),200)),''),
      buraco = v_bur,
      cor_nome = case when v_bur then '#FF0000' when cor_nome = '#FF0000' then '#00B050' else cor_nome end,
      editado_por = v_quem, editado_em = now()
    where id = p_id;
    return jsonb_build_object('ok', true, 'id', p_id);
  end if;

  -- incluir: logo abaixo da linha p_id (se p_id for o cabeçalho do setor, entra como primeira linha do setor)
  select coalesce(min(ordem), r.ordem + 1) into v_ord from equipe_escala
    where dia = r.dia and unidade = r.unidade and ordem > r.ordem;
  v_ord := r.ordem + (v_ord - r.ordem) / 2;
  insert into equipe_escala (unidade, dia, ordem, tipo, turno, setor, funcao, nome, inicio, int_ini, int_fim, fim, carga, obs, buraco,
    cor_funcao, cor_nome, cor_hora, fonte, carregado_em, origem, editado_por, editado_em)
  values (r.unidade, r.dia, v_ord, 'linha', r.turno, case when r.tipo = 'setor' then r.funcao else r.setor end,
    coalesce(nullif(btrim(left(coalesce(p_dados->>'funcao',''),40)),''), case when r.tipo = 'linha' then r.funcao else 'Taxa' end),
    v_nome, v_ini, v_ii, v_if, v_fim, v_carga, nullif(btrim(left(coalesce(p_dados->>'obs',''),200)),''), v_bur,
    '#FFFF00', case when v_bur then '#FF0000' else '#00B050' end, '#FFFF00',
    'incluído na tela por ' || v_quem, now(), 'tela', v_quem, now())
  returning id into v_novo;
  return jsonb_build_object('ok', true, 'id', v_novo);
end $function$;

revoke all on function public.equipe_escala_editar(text,bigint,jsonb) from public, anon;
grant execute on function public.equipe_escala_editar(text,bigint,jsonb) to authenticated;

create or replace function public.freela_taxas_turno(p_chave text, p_dia date, p_turno text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
-- 12/12/2026: também quem foi posto na tela numa linha amarela (taxa) da Escala da equipe.
declare v_ok boolean;
begin
  select encode(extensions.digest(coalesce(p_chave, ''), 'sha256'), 'hex') = decrypted_secret into v_ok
    from vault.decrypted_secrets where name = 'freela_cdmia_segredo';
  if not coalesce(v_ok, false) then raise exception 'chave inválida' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(distinct jsonb_build_object('nome', nome, 'setor', setor)) from (
    select btrim(p.quem) nome, initcap(lower(regexp_replace(e.setor, '\s+(DIA|NOITE)$', '', 'i'))) setor
      from equipe_escala e join equipe_escala_pedido p on p.escala_id = e.id
     where e.dia = p_dia and upper(e.turno) = upper(p_turno) and p.status in ('pedido', 'coberto') and nullif(btrim(p.quem), '') is not null
    union
    select btrim(e.nome), initcap(lower(regexp_replace(e.setor, '\s+(DIA|NOITE)$', '', 'i')))
      from equipe_escala e
     where e.dia = p_dia and upper(e.turno) = upper(p_turno) and e.editado_em is not null and not e.buraco
       and upper(coalesce(e.cor_funcao, '')) = '#FFFF00' and nullif(btrim(e.nome), '') is not null
    union
    select f.nome, f.setor from freela_contato f
     where upper(p_turno) = 'NOITE' and f.ativo and coalesce(f.confianca, '') <> 'nao_chamar'
       and exists (select 1 from freela_contato_evento ev where ev.contato_id = f.id and ev.tipo = 'confirmou'
                    and (ev.quando at time zone 'America/Sao_Paulo')::date = p_dia)
  ) x), '[]'::jsonb);
end $function$;
