-- Folga / folga abonada / falta / atestado lançados pelo RH na aba Ponto (04/12/2026).
-- Uma marca por pessoa e dia. Quem tem a chave do ponto (pode_ver_ponto) marca ou limpa; o banco grava quem e quando.
-- O aviso de ponto das 8h30 lê esta tabela: folga e folga abonada deixam de ser cobradas; falta conta como respondida.
create table if not exists public.ponto_marca (
  dia         date    not null,
  pessoa_id   integer not null references public.rh_pessoa(id),
  unidade     text,
  tipo        text    not null check (tipo in ('FOLGA','FOLGA_ABONADA','FALTA','ATESTADO')),
  autor_email text    not null,
  em          timestamptz not null default now(),
  primary key (dia, pessoa_id)
);
alter table public.ponto_marca enable row level security;
revoke all on public.ponto_marca from anon, authenticated;
grant select on public.ponto_marca to authenticated;
drop policy if exists ponto_marca_ler on public.ponto_marca;
create policy ponto_marca_ler on public.ponto_marca for select to authenticated using (coalesce(public.pode_ver_ponto(), false));

-- único caminho de escrita: confere a chave e o dia (até 8 dias para trás). p_tipo nulo limpa a marca.
create or replace function public.ponto_marca_gravar(p_dia date, p_pessoa_id integer, p_unidade text, p_tipo text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_tipo text := nullif(upper(btrim(coalesce(p_tipo, ''))), '');
begin
  if v_email = '' or not coalesce(public.pode_ver_ponto(), false) then
    raise exception 'sem acesso ao ponto' using errcode = '42501';
  end if;
  if p_dia is null or p_dia > (now() at time zone 'America/Sao_Paulo')::date
     or p_dia < (now() at time zone 'America/Sao_Paulo')::date - 8 then
    raise exception 'dia fora da janela do ponto' using errcode = '22023';
  end if;
  if not exists (select 1 from rh_pessoa where id = p_pessoa_id) then
    raise exception 'pessoa não encontrada' using errcode = '22023';
  end if;
  if v_tipo is null then
    delete from ponto_marca where dia = p_dia and pessoa_id = p_pessoa_id;
    return jsonb_build_object('pessoa_id', p_pessoa_id, 'tipo', null);
  end if;
  if v_tipo not in ('FOLGA','FOLGA_ABONADA','FALTA','ATESTADO') then
    raise exception 'tipo inválido' using errcode = '22023';
  end if;
  insert into ponto_marca (dia, pessoa_id, unidade, tipo, autor_email)
  values (p_dia, p_pessoa_id, nullif(btrim(coalesce(p_unidade, '')), ''), v_tipo, v_email)
  on conflict (dia, pessoa_id) do update set tipo = excluded.tipo, unidade = excluded.unidade, autor_email = excluded.autor_email, em = now();
  return jsonb_build_object('pessoa_id', p_pessoa_id, 'tipo', v_tipo, 'autor_email', v_email);
end $$;
revoke all on function public.ponto_marca_gravar(date, integer, text, text) from public, anon;
grant execute on function public.ponto_marca_gravar(date, integer, text, text) to authenticated;
