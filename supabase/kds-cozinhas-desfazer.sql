-- Desfaz o KDS das cozinhas (kds-cozinhas.sql)
select cron.unschedule('kds-ifood') where exists (select 1 from cron.job where jobname='kds-ifood');
select cron.unschedule('kds-limpar') where exists (select 1 from cron.job where jobname='kds-limpar');
drop function if exists public.kds_marcar(uuid,text,boolean);
drop function if exists public.kds_tela();
drop function if exists public.kds_pode();
drop function if exists public.kds_ifood_ler();
drop function if exists public.kds_carregar_recentes(int);
drop function if exists public.kds_montar_linhas(jsonb,bigint);
drop function if exists public.kds_cozinha(text,text,bigint);
drop function if exists public.kds_classe(text,text);
drop function if exists public.kds_norm(text);
drop table if exists public.kds_toque;
drop table if exists public.kds_pedido;
delete from public.robo_sinal where robo = 'kds-ifood';
