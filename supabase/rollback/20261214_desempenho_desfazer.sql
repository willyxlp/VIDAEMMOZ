-- Desfazer índices FK criados em 2026-12-14
do $$ declare i record; begin
  for i in select indexname from pg_indexes where schemaname='public' and indexname like 'idx_fk_%'
  loop execute format('drop index if exists public.%I', i.indexname); end loop;
end $$;
-- As políticas: voltar a escrever auth.uid() sem (select ...) é só desempenho; a versão original está em
-- supabase/backup/politicas_e_permissoes_antes_auditoria_2026-12-14.sql (secção POLÍTICAS).
