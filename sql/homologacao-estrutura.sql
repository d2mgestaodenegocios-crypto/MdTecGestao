-- MdTec Gestão — ESTRUTURA do banco de HOMOLOGAÇÃO (rodar só no projeto Supabase de teste, uma vez)
create table if not exists public.app_data (
  id      bigint primary key,
  payload jsonb
);
alter table public.app_data enable row level security;
-- tempo real (o sistema escuta as mudanças desta tabela)
do $$ begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='app_data') then
    alter publication supabase_realtime add table public.app_data;
  end if;
end $$;
-- Depois rode, neste mesmo banco de teste: 00-bucket-instagram.sql, 02-reforco-permissoes.sql,
-- 04-tabela-tarefas.sql e 05-backup-diario.sql. Então importe os dados (ver GUIA, passo 2).
