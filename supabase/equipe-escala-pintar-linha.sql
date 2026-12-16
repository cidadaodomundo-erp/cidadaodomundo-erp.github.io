-- 16/12/2026 (Fábio: "uma opção de pintar a linha inteira"): a cor pintada na tela (cor_tela) pode valer só para o nome
-- (como era) ou para a linha toda. Guarda a escolha em cor_tela_linha. Só acrescenta; nada é apagado.
alter table public.equipe_escala     add column if not exists cor_tela_linha boolean not null default false;
alter table public.equipe_escala_5x2 add column if not exists cor_tela_linha boolean not null default false;
do $$
declare d text;
begin
  d := pg_get_functiondef('public.equipe_escala_ler(date,integer,text)'::regprocedure);
  if position('''ptl''' in d) = 0 then
    d := replace(d, '''pt'', e.cor_tela,', '''pt'', e.cor_tela, ''ptl'', e.cor_tela_linha,');
    execute d;
  end if;
  d := pg_get_functiondef('public.equipe_escala_editar(text,bigint,jsonb)'::regprocedure);
  if position('cor_tela_linha' in d) = 0 then
    d := replace(d, 'else cor_tela end,',
      'else cor_tela end,' || chr(10) || '      cor_tela_linha = case when p_dados ? ''cor_tela_linha'' then coalesce(p_dados->>''cor_tela_linha'','''') in (''1'',''true'') else cor_tela_linha end,');
    execute d;
  end if;
end $$;
