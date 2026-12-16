-- Desfaz equipe-escala-cor-linha-nome.sql.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.equipe_escala_ler(date,integer,text)'::regprocedure);
  execute replace(d, ', ''pf'', e.cor_tela_fundo', '');
  d := pg_get_functiondef('public.equipe_escala_editar(text,bigint,jsonb)'::regprocedure);
  execute regexp_replace(d, '\n      cor_tela_fundo = [^\n]*', '');
end $$;
alter table public.equipe_escala     drop column if exists cor_tela_fundo;
alter table public.equipe_escala_5x2 drop column if exists cor_tela_fundo;
