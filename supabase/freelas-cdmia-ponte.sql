-- 12/12/2026 — Ponte CDM IA -> Quem chamamos (ok do Fábio no cartão "Ligar, de hora em hora").
-- O leitor do WhatsApp da Cidadão do Mundo IA (banco pessoal) manda, de hora em hora, SÓ: id da conversa, telefone,
-- nome do contato e as horas da última mensagem dela e da nossa. Nenhum texto de conversa entra no ERP.
-- Chave conferida pelo hash guardado no cofre do ERP ('freela_cdmia_segredo'), igual à chegada_copia_receber.
alter table public.freela_contato add column if not exists wa_conversa_id text;

create or replace function public.freela_cdmia_receber(p_chave text, p_itens jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_ok boolean; i jsonb; f record; v_ele timestamptz; v_nos timestamptz; v_tel text; v_nome text;
        n_novos int := 0; n_resp int := 0; n_cham int := 0;
begin
  select encode(extensions.digest(coalesce(p_chave, ''), 'sha256'), 'hex') = decrypted_secret into v_ok
    from vault.decrypted_secrets where name = 'freela_cdmia_segredo';
  if not coalesce(v_ok, false) then raise exception 'chave inválida' using errcode = '42501'; end if;
  for i in select * from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) loop
    v_ele := nullif(i->>'ele', '')::timestamptz;
    v_nos := nullif(i->>'nos', '')::timestamptz;
    v_tel := right(regexp_replace(coalesce(i->>'tel', ''), '\D', '', 'g'), 8);
    select * into f from freela_contato c
     where c.wa_conversa_id = i->>'cid'
        or (length(v_tel) = 8 and right(regexp_replace(coalesce(c.telefone, ''), '\D', '', 'g'), 8) = v_tel)
     order by (c.wa_conversa_id = i->>'cid') desc nulls last, c.ativo desc, c.id limit 1;
    if not found then
      -- só cria quem o Fábio marcou como interessado no nome do contato do WhatsApp
      if coalesce(i->>'nome', '') !~* 'interessad' then continue; end if;
      v_nome := left(btrim(regexp_replace(i->>'nome', '\s*(\(|interessad).*$', '', 'i')), 80);
      if v_nome = '' then continue; end if;
      insert into freela_contato (nome, telefone, setor, tipo, loja, ativo, chamado, confianca, situacao, canal_ultimo, wa_conversa_id)
      values (v_nome, nullif(i->>'tel', ''),
              case when i->>'nome' ~* 'cozinh' then 'Cozinha' when i->>'nome' ~* 'sal[aã]o|atend|gar[cç]' then 'Salão' end,
              'Taxa', 'AGUA VERDE', true, false, 'avaliacao', 'interessado', 'CDM IA', i->>'cid')
      returning * into f;
      n_novos := n_novos + 1;
    elsif f.wa_conversa_id is null then
      update freela_contato set wa_conversa_id = i->>'cid' where id = f.id;
    end if;
    if v_ele is not null and v_ele > coalesce(f.respondeu_em, '-infinity') + interval '1 minute' then
      insert into freela_contato_evento (contato_id, quando, tipo, canal, quem) values (f.id, v_ele, 'respondeu', 'CDM IA', 'leitor CDM IA');
      update freela_contato set respondeu_em = v_ele, canal_ultimo = 'CDM IA',
             situacao = case when situacao is null or situacao in ('chamado', 'sumiu') then 'interessado' else situacao end
       where id = f.id;
      n_resp := n_resp + 1;
    end if;
    if v_nos is not null and v_nos > coalesce(f.ultimo_contato_em, '-infinity') + interval '1 minute' then
      insert into freela_contato_evento (contato_id, quando, tipo, canal, quem) values (f.id, v_nos, 'chamamos', 'CDM IA', 'leitor CDM IA');
      update freela_contato set ultimo_contato_em = v_nos, canal_ultimo = 'CDM IA', chamado = true,
             situacao = case when situacao is null or situacao = 'interessado' then 'chamado' else situacao end
       where id = f.id;
      n_cham := n_cham + 1;
    end if;
    update freela_contato set esperando_nos =
        coalesce(confianca, '') <> 'nao_chamar' and coalesce(situacao, '') not in ('nao_chamar', 'recusou', 'confirmou')
        and respondeu_em is not null and respondeu_em > coalesce(ultimo_contato_em, '-infinity')
     where id = f.id;
  end loop;
  return jsonb_build_object('novos', n_novos, 'respostas', n_resp, 'chamados', n_cham);
end $$;
revoke all on function public.freela_cdmia_receber(text, jsonb) from public;
grant execute on function public.freela_cdmia_receber(text, jsonb) to anon, authenticated;
