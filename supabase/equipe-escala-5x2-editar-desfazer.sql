-- Desfaz supabase/equipe-escala-5x2-editar.sql (a aba Escala 5x2 volta a ser só leitura no banco).
drop function if exists public.equipe_escala_5x2_editar(text,bigint,jsonb);
-- A tabela equipe_escala_5x2_apagada guarda linhas apagadas; só apague se estiver vazia:
-- drop table if exists public.equipe_escala_5x2_apagada;
