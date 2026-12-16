-- Desfaz equipe-escala-pintar-linha.sql: tira a chave 'ptl' e o campo cor_tela_linha das funções e apaga a coluna.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.equipe_escala_ler(date,integer,text)'::regprocedure);
  execute replace(d, ', ''ptl'', e.cor_tela_linha', '');
  d := pg_get_functiondef('public.equipe_escala_editar(text,bigint,jsonb)'::regprocedure);
  execute regexp_replace(d, '\n      cor_tela_linha = [^\n]*', '');
end $$;
alter table public.equipe_escala     drop column if exists cor_tela_linha;
alter table public.equipe_escala_5x2 drop column if exists cor_tela_linha;
