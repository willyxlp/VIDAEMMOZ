-- Histórico de dinheiro (Q18): cada vez que a mola de um jogador muda, fica uma linha com o valor, o saldo e a ação que a mexeu.
-- A ação vem do nome da função que o jogo chamou (lido de current_query()); fica NULL se não der para ler.
-- Guardamos só 14 dias por jogador. Só o próprio jogador lê as suas linhas.
-- Reverter: supabase/rollback/20261215_historico_mola.sql
CREATE TABLE IF NOT EXISTS mola_historico (
  id bigserial PRIMARY KEY, jogador_id uuid NOT NULL, delta bigint NOT NULL, saldo bigint NOT NULL, motivo text, criado_em timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS mola_historico_jogador_idx ON mola_historico (jogador_id, criado_em DESC);
ALTER TABLE mola_historico ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS mola_historico_ler ON mola_historico;
CREATE POLICY mola_historico_ler ON mola_historico FOR SELECT TO authenticated USING (jogador_id = auth.uid());
REVOKE ALL ON mola_historico FROM anon; REVOKE INSERT, UPDATE, DELETE ON mola_historico FROM authenticated;

CREATE OR REPLACE FUNCTION public._mola_registar() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE q text; m text;
BEGIN
  IF NEW.mola IS NOT DISTINCT FROM OLD.mola THEN RETURN NEW; END IF;
  BEGIN q := current_query(); EXCEPTION WHEN OTHERS THEN q := NULL; END;
  m := substring(coalesce(q, '') from '"public"\."([a-z_0-9]+)"\s*\(');
  INSERT INTO mola_historico (jogador_id, delta, saldo, motivo) VALUES (NEW.id, coalesce(NEW.mola,0) - coalesce(OLD.mola,0), coalesce(NEW.mola,0), m);
  IF random() < 0.02 THEN DELETE FROM mola_historico WHERE jogador_id = NEW.id AND criado_em < now() - interval '14 days'; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS jogadores_mola_historico ON jogadores;
CREATE TRIGGER jogadores_mola_historico AFTER UPDATE OF mola ON jogadores FOR EACH ROW EXECUTE FUNCTION public._mola_registar();
