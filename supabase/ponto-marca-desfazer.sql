-- Desfaz supabase/ponto-marca.sql
drop function if exists public.ponto_marca_gravar(date, integer, text, text);
drop table if exists public.ponto_marca;
