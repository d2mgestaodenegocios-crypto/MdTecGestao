-- ═══════════════════════════════════════════════════════════════════════════
-- MdTec Gestão — BACKUP DIÁRIO AUTOMÁTICO (fica dentro do próprio banco, guarda 14 dias)
--
-- Todo dia às 03:17 (horário de Brasília) copia os documentos do sistema (tudo menos as mídias)
-- para a tabela backup_diario. Ninguém acessa essa tabela pelo site (só pelo painel do Supabase).
-- Isto protege contra erro humano/defeito no sistema. Para desastre no Supabase, continue baixando
-- de vez em quando o "Exportar backup" do sistema e guarde fora (ex.: no Drive).
-- ═══════════════════════════════════════════════════════════════════════════
begin;

create table if not exists public.backup_diario (
  dia      date   not null,
  id       bigint not null,
  payload  jsonb,
  tamanho  integer,
  primary key (dia, id)
);
alter table public.backup_diario enable row level security; -- sem regras = sem acesso pelo site

create or replace function public.fazer_backup_diario(dias_guardar int default 14)
returns text language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into backup_diario (dia, id, payload, tamanho)
  select current_date, id, payload, octet_length(payload::text) from app_data where id < 1000000000
  on conflict (dia, id) do update set payload = excluded.payload, tamanho = excluded.tamanho;
  get diagnostics n = row_count;
  delete from backup_diario where dia < current_date - dias_guardar;
  return n || ' documento(s) guardado(s) em ' || to_char(current_date, 'DD/MM/YYYY');
end $$;
-- a função não pode ser chamada pelo site
revoke all on function public.fazer_backup_diario(int) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.fazer_backup_diario(int) from anon, authenticated';
  end if;
end $$;

commit;

-- agenda diária (pg_cron — o mesmo recurso que já roda o robô do Instagram)
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'mdtec-backup-diario';
    perform cron.schedule('mdtec-backup-diario', '17 6 * * *', 'select public.fazer_backup_diario(14)'); -- 06:17 UTC = 03:17 Brasília
    raise notice 'Backup diário agendado.';
  else
    raise notice 'pg_cron não está ligado: ligue em Database → Extensions → pg_cron e rode este script de novo.';
  end if;
end $$;

-- primeiro backup agora (deve responder "N documento(s) guardado(s) em ...")
select public.fazer_backup_diario(14) as resultado;

-- ── COMO RESTAURAR (exemplo — NÃO rode sem necessidade) ──────────────────
-- Ver os backups:      select dia, id, tamanho from backup_diario order by dia desc, id;
-- Voltar um documento: update app_data set payload = (select payload from backup_diario where dia = '2026-12-09' and id = 1) where id = 1;
