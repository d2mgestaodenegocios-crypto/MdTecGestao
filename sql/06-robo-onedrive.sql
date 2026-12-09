-- ═══════════════════════════════════════════════════════════════════════════
-- MdTec Gestão — ROBÔ DO ONEDRIVE: tabelas e agendamento (a cada 15 minutos)
-- Rodar no SQL Editor (primeiro no banco de HOMOLOGAÇÃO). Pode rodar mais de uma vez.
--
-- ANTES de rodar, troque nas linhas do agendamento (no fim do arquivo):
--   SEU_PROJETO     → o código do projeto (o que vem antes de .supabase.co na URL)
--   SEU_CRON_SECRET → o mesmo valor do segredo CRON_SECRET das Edge Functions
-- ═══════════════════════════════════════════════════════════════════════════
begin;

-- conexão com a conta Microsoft (uma só) — guarda o token: NINGUÉM acessa pelo site
create table if not exists public.onedrive_conexao (
  id               int primary key default 1 check (id = 1),
  refresh_token    text,
  access_token     text,
  expira_em        timestamptz,
  conta_email      text,
  conta_nome       text,
  conectado_em     timestamptz,
  conectado_por    text,
  erro             text,
  ultima_rodada    timestamptz,
  ultimo_resultado jsonb,
  atualizado_em    timestamptz default now()
);

-- ponto de leitura de cada pasta (o "delta" da Microsoft: só o que mudou desde a última vez)
create table if not exists public.onedrive_pastas (
  pasta_id            text primary key,
  drive_id            text not null,
  conta_id            text,
  delta_link          text,
  importar_existentes boolean not null default false,
  ultimo_erro         text,
  atualizado_em       timestamptz default now()
);

-- arquivos já importados (garante que a mesma imagem nunca vira dois posts)
create table if not exists public.onedrive_importados (
  item_id      text primary key,
  conta_id     text,
  post_id      text,
  nome         text,
  importado_em timestamptz not null default now()
);

-- só o robô (service role) acessa estas tabelas
alter table public.onedrive_conexao    enable row level security;
alter table public.onedrive_pastas     enable row level security;
alter table public.onedrive_importados enable row level security;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on public.onedrive_conexao, public.onedrive_pastas, public.onedrive_importados from anon, authenticated';
  end if;
end $$;

commit;

-- agendamento: chama o robô a cada 15 minutos (pg_cron + pg_net, os mesmos do robô do Instagram)
do $$ begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') or not exists (select 1 from pg_extension where extname = 'pg_net') then
    raise notice 'Ligue as extensões pg_cron e pg_net (Database → Extensions) e rode este script de novo.';
    return;
  end if;
  perform cron.unschedule(jobid) from cron.job where jobname = 'mdtec-onedrive';
  perform cron.schedule('mdtec-onedrive', '*/15 * * * *', $cron$
    select net.http_post(
      url     := 'https://SEU_PROJETO.supabase.co/functions/v1/onedrive/cron',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'SEU_CRON_SECRET'),
      body    := '{}'::jsonb,
      timeout_milliseconds := 140000
    );
  $cron$);
  raise notice 'Robô do OneDrive agendado a cada 15 minutos.';
end $$;

-- conferência
select 'tabelas' as item, count(*)::text as valor from pg_tables where schemaname = 'public' and tablename like 'onedrive_%';
