-- Machambas bloqueadas até haver terra de cultivo (decisão do CEO, 2026-12-15). Só bloqueia PLANTAR; colher o que já existe continua a funcionar.
-- Reverter: supabase/rollback/20261215_lavras_bloqueadas.sql
CREATE OR REPLACE FUNCTION public.lavra_plantar(p_cultura text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions','pg_temp' AS $function$
BEGIN
  RAISE EXCEPTION 'As machambas abrem em breve: ainda não há terra de cultivo.';
END $function$;
