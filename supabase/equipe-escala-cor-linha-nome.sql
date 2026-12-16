-- 16/12/2026 (Fábio: "pintar a linha inteira de amarelo e depois pintar só o nome de verde, e a linha continua amarela"):
-- duas cores independentes pintadas na tela: cor_tela_fundo (linha inteira) e cor_tela (só o nome, já existia).
-- Só acrescenta. A caixinha cor_tela_linha (de 16/12, ninguém chegou a usar) fica sem uso na tela.
alter table public.equipe_escala     add column if not exists cor_tela_fundo text;
alter table public.equipe_escala_5x2 add column if not exists cor_tela_fundo text;
do $$
declare d text;
begin
  d := pg_get_functiondef('public.equipe_escala_ler(date,integer,text)'::regprocedure);
  if position('''pf''' in d) = 0 then
    d := replace(d, '''pt'', e.cor_tela,', '''pt'', e.cor_tela, ''pf'', e.cor_tela_fundo,');
    execute d;
  end if;
  d := pg_get_functiondef('public.equipe_escala_editar(text,bigint,jsonb)'::regprocedure);
  if position('cor_tela_fundo' in d) = 0 then
    d := replace(d, 'else cor_tela end,',
      'else cor_tela end,' || chr(10) || '      cor_tela_fundo = case when p_dados ? ''cor_tela_fundo'' then (case when (p_dados->>''cor_tela_fundo'') ~ ''^#[0-9A-Fa-f]{6}$'' then upper(p_dados->>''cor_tela_fundo'') else null end) else cor_tela_fundo end,');
    execute d;
  end if;
end $$;
