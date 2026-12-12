-- 12/12/2026 — Taxas e Freelas: "Quem chamamos" (pedido do Fábio).
-- Um lugar para ver todas as pessoas interessadas, quem chamamos, quando, por qual canal, quem respondeu e o status.
-- Só cadastro mínimo empresarial: nada de texto de conversa, nada de observação livre.
-- Leitura e escrita só pelas duas funções abaixo (mesma conferência de loja do freela_editar).

alter table public.freela_contato
  add column if not exists confianca text check (confianca in ('titular', 'avaliacao', 'nao_chamar')),
  add column if not exists situacao text check (situacao in ('interessado', 'chamado', 'confirmou', 'recusou', 'sumiu', 'nao_chamar')),
  add column if not exists canal_ultimo text,
  add column if not exists ultimo_contato_em timestamptz,
  add column if not exists respondeu_em timestamptz,
  add column if not exists esperando_nos boolean not null default false,
  add column if not exists trabalhou integer not null default 0,
  add column if not exists faltas integer not null default 0;

create table if not exists public.freela_contato_evento (
  id bigserial primary key,
  contato_id bigint not null references public.freela_contato(id),
  quando timestamptz not null default now(),
  tipo text not null check (tipo in ('chamamos', 'respondeu', 'confirmou', 'recusou', 'trabalhou', 'faltou', 'sumiu', 'nao_chamar', 'titular', 'avaliacao')),
  canal text check (canal in ('CDM IA', 'SAC Água Verde', 'WhatsApp Ahú', 'Freela Certo', 'Pessoalmente', 'Outro')),
  quem text
);
create index if not exists freela_contato_evento_contato on public.freela_contato_evento (contato_id, quando desc);
alter table public.freela_contato_evento enable row level security;
revoke all on public.freela_contato_evento from anon, authenticated;

-- Lojas da conta (sem REDE), normalizadas.
create or replace function public.freela_minhas_lojas_norm()
returns text[] language sql stable security definer set search_path to 'public' as $$
  select array_agg(distinct freela_norm_loja(l.loja))
    from painel_minhas_lojas() p cross join lateral unnest(p.lojas) l(loja)
   where freela_norm_loja(l.loja) not in ('', 'REDE');
$$;
revoke all on function public.freela_minhas_lojas_norm() from public, anon;

-- Lista para a tela: ativos + os marcados "não chamar" (mesmo fora da lista), só das lojas da conta.
create or replace function public.freela_acompanhar_listar()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v text[] := freela_minhas_lojas_norm();
begin
  if v is null then raise exception 'Sua conta não tem loja cadastrada.'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', f.id, 'nome', f.nome, 'setor', f.setor, 'tipo', f.tipo, 'loja', f.loja,
      'confianca', f.confianca, 'situacao', f.situacao, 'canal', f.canal_ultimo,
      'ultimo_contato_em', f.ultimo_contato_em, 'respondeu_em', f.respondeu_em,
      'esperando_nos', f.esperando_nos, 'trabalhou', f.trabalhou, 'faltas', f.faltas,
      'eventos', coalesce((select jsonb_agg(jsonb_build_object('quando', e.quando, 'tipo', e.tipo, 'canal', e.canal, 'quem', e.quem) order by e.quando desc)
                             from (select * from freela_contato_evento e where e.contato_id = f.id order by e.quando desc limit 6) e), '[]'::jsonb)
    ) order by f.nome)
    from freela_contato f
    where (f.ativo is true or f.confianca = 'nao_chamar')
      and f.loja is not null and freela_norm_loja(f.loja) = any (v)
      and (f.confianca is not null or f.situacao is not null or f.esperando_nos)
  ), '[]'::jsonb);
end $$;
revoke all on function public.freela_acompanhar_listar() from public, anon;
grant execute on function public.freela_acompanhar_listar() to authenticated;

-- Anota um fato: chamamos / respondeu / confirmou / recusou / trabalhou / faltou / sumiu / nao_chamar / titular / avaliacao.
create or replace function public.freela_registrar(p_id bigint, p_tipo text, p_canal text default null)
returns text language plpgsql security definer set search_path to 'public' as $$
declare v text[] := freela_minhas_lojas_norm(); v_loja text; v_quem text := coalesce(auth.jwt() ->> 'email', 'sem e-mail');
begin
  if v is null then raise exception 'Sua conta não tem loja cadastrada.'; end if;
  select f.loja into v_loja from freela_contato f where f.id = p_id for update;
  if not found then raise exception 'Pessoa não encontrada.'; end if;
  if v_loja is null or not (freela_norm_loja(v_loja) = any (v)) then raise exception 'Esta pessoa é de outra loja.'; end if;
  insert into freela_contato_evento (contato_id, tipo, canal, quem) values (p_id, p_tipo, p_canal, v_quem);
  update freela_contato f set
    situacao = case p_tipo when 'chamamos' then 'chamado' when 'confirmou' then 'confirmou' when 'recusou' then 'recusou'
                           when 'sumiu' then 'sumiu' when 'nao_chamar' then 'nao_chamar'
                           when 'respondeu' then coalesce(nullif(f.situacao, 'sumiu'), 'interessado') else f.situacao end,
    confianca = case p_tipo when 'nao_chamar' then 'nao_chamar' when 'titular' then 'titular' when 'avaliacao' then 'avaliacao' else f.confianca end,
    esperando_nos = case p_tipo when 'respondeu' then true when 'titular' then f.esperando_nos when 'avaliacao' then f.esperando_nos else false end,
    ultimo_contato_em = case when p_tipo in ('titular', 'avaliacao') then f.ultimo_contato_em else now() end,
    canal_ultimo = coalesce(p_canal, f.canal_ultimo),
    respondeu_em = case when p_tipo in ('respondeu', 'confirmou', 'recusou') then now() else f.respondeu_em end,
    trabalhou = f.trabalhou + case when p_tipo = 'trabalhou' then 1 else 0 end,
    faltas = f.faltas + case when p_tipo = 'faltou' then 1 else 0 end
  where f.id = p_id;
  return 'ok';
end $$;
revoke all on function public.freela_registrar(bigint, text, text) from public, anon;
grant execute on function public.freela_registrar(bigint, text, text) to authenticated;
