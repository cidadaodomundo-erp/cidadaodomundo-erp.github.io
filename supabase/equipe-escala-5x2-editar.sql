-- 29/12/2026 (Fábio: "coloque nessa planilha para eu poder editar, igual as outras ... está tudo travado"):
-- a aba Escala 5x2 passa a editar nome, horário, cor e incluir/apagar linha, como a aba Dia.
-- Mesma regra de equipe_escala_editar, mas na tabela equipe_escala_5x2. Apagar guarda cópia em equipe_escala_5x2_apagada.
-- Desfazer: supabase/equipe-escala-5x2-editar-desfazer.sql
create table if not exists public.equipe_escala_5x2_apagada (
  id bigint primary key, linha jsonb, apagado_por text, apagado_em timestamptz default now());
alter table public.equipe_escala_5x2_apagada enable row level security;
revoke all on public.equipe_escala_5x2_apagada from anon, authenticated;

create or replace function public.equipe_escala_5x2_editar(p_acao text, p_id bigint, p_dados jsonb default '{}'::jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  r equipe_escala_5x2%rowtype; v_quem text := coalesce(auth.jwt()->>'email','?');
  v_nome text; v_bur boolean; v_ini time; v_ii time; v_if time; v_fim time; v_carga text; v_min int; v_ord numeric; v_novo bigint;
  function_hm constant text := '^([01]?[0-9]|2[0-3]):[0-5][0-9]$';
begin
  if not (coalesce(public.pode_ver_pessoal(), false) or coalesce(public.tr_eh_operacional(), false)) then raise exception 'Sem permissao' using errcode='42501'; end if;
  if p_acao not in ('alterar','incluir','apagar') then raise exception 'acao invalida' using errcode='22023'; end if;
  select * into r from equipe_escala_5x2 where id = p_id and ordem is not null;
  if not found then raise exception 'linha nao encontrada' using errcode='22023'; end if;
  if p_acao <> 'incluir' and r.tipo <> 'linha' then raise exception 'so linhas de pessoa podem ser editadas' using errcode='22023'; end if;

  if p_acao = 'apagar' then
    insert into equipe_escala_5x2_apagada (id, linha, apagado_por)
      select e.id, to_jsonb(e), v_quem from equipe_escala_5x2 e where e.id = p_id on conflict (id) do nothing;
    delete from equipe_escala_5x2 where id = p_id;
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
    update equipe_escala_5x2 set
      nome = v_nome,
      funcao = coalesce(nullif(btrim(left(coalesce(p_dados->>'funcao',''),40)),''), funcao),
      inicio = v_ini, int_ini = v_ii, int_fim = v_if, fim = v_fim, carga = v_carga,
      obs = nullif(btrim(left(coalesce(p_dados->>'obs',''),200)),''),
      buraco = v_bur,
      cor_nome = case when v_bur then '#FF0000' when cor_nome = '#FF0000' then '#00B050' else cor_nome end,
      cor_tela = case when p_dados ? 'cor_tela' then (case when (p_dados->>'cor_tela') ~ '^#[0-9A-Fa-f]{6}$' then upper(p_dados->>'cor_tela') else null end) else cor_tela end,
      cor_tela_fundo = case when p_dados ? 'cor_tela_fundo' then (case when (p_dados->>'cor_tela_fundo') ~ '^#[0-9A-Fa-f]{6}$' then upper(p_dados->>'cor_tela_fundo') else null end) else cor_tela_fundo end,
      cor_tela_linha = case when p_dados ? 'cor_tela_linha' then coalesce(p_dados->>'cor_tela_linha','') in ('1','true') else cor_tela_linha end,
      editado_por = v_quem, editado_em = now()
    where id = p_id;
    return jsonb_build_object('ok', true, 'id', p_id);
  end if;

  select coalesce(min(ordem), r.ordem + 1) into v_ord from equipe_escala_5x2
    where dia = r.dia and unidade = r.unidade and ordem > r.ordem;
  v_ord := r.ordem + (v_ord - r.ordem) / 2;
  insert into equipe_escala_5x2 (unidade, dia, ordem, tipo, turno, setor, funcao, nome, inicio, int_ini, int_fim, fim, carga, obs, buraco,
    cor_funcao, cor_nome, cor_hora, fonte, carregado_em, origem, editado_por, editado_em)
  values (r.unidade, r.dia, v_ord, 'linha', r.turno, case when r.tipo = 'setor' then r.funcao else r.setor end,
    coalesce(nullif(btrim(left(coalesce(p_dados->>'funcao',''),40)),''), case when r.tipo = 'linha' then r.funcao else 'Taxa' end),
    v_nome, v_ini, v_ii, v_if, v_fim, v_carga, nullif(btrim(left(coalesce(p_dados->>'obs',''),200)),''), v_bur,
    '#FFFF00', case when v_bur then '#FF0000' else '#00B050' end, '#FFFF00',
    'incluído na tela por ' || v_quem, now(), 'tela', v_quem, now())
  returning id into v_novo;
  return jsonb_build_object('ok', true, 'id', v_novo);
end $function$;
revoke all on function public.equipe_escala_5x2_editar(text,bigint,jsonb) from public, anon;
grant execute on function public.equipe_escala_5x2_editar(text,bigint,jsonb) to authenticated;
