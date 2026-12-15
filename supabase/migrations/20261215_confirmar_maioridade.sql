-- confirmar_maioridade(): o jogador declara ter 18+ anos; desbloqueia romance (jogadores.maior = true).
-- Reverter: supabase/rollback/20261215_confirmar_maioridade.sql
CREATE OR REPLACE FUNCTION public.confirmar_maioridade() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE u uuid := auth.uid(); me jogadores%rowtype;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  UPDATE jogadores SET maior = true WHERE id = u RETURNING * INTO me;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  RETURN jsonb_build_object('ok', true, 'msg', 'Confirmado. O romance está desbloqueado.', 'tipo', 'bom', 'jogador', to_jsonb(me));
END $$;
REVOKE ALL ON FUNCTION public.confirmar_maioridade() FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.confirmar_maioridade() TO authenticated;
