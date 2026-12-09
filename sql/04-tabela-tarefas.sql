-- ═══════════════════════════════════════════════════════════════════════════
-- MdTec Gestão — TABELA "tarefas" (uma linha por tarefa) — FASE 1: espelho
--
-- O sistema continua usando o documento principal (app_data linha 1) como fonte da verdade.
-- Com o index.html novo, cada tarefa salva também é copiada para esta tabela.
-- Fase 2 (depois de conferir em homologação que a tabela bate): o sistema passa a ler daqui.
-- Pode rodar mais de uma vez sem problema.
-- ═══════════════════════════════════════════════════════════════════════════
begin;

create table if not exists public.tarefas (
  id             text primary key,
  dados          jsonb  not null,
  atualizado_em  bigint not null default 0,      -- carimbo (ms) da versão
  atualizado_por text,
  excluida       boolean not null default false, -- exclusão "suave": dá para recuperar
  criado_em      timestamptz not null default now()
);
create index if not exists tarefas_atualizado_em_idx on public.tarefas (atualizado_em);
create index if not exists tarefas_status_idx on public.tarefas ((dados->>'status')) where not excluida;

-- uma gravação mais ANTIGA que a já guardada é ignorada (evita que uma aba atrasada desfaça a mais nova)
create or replace function public.tarefas_so_versao_nova() returns trigger language plpgsql as $$
begin
  if new.atualizado_em < old.atualizado_em then return null; end if;
  return new;
end $$;
drop trigger if exists tarefas_so_versao_nova on public.tarefas;
create trigger tarefas_so_versao_nova before update on public.tarefas
  for each row execute function public.tarefas_so_versao_nova();

-- permissões: só usuários logados; ninguém apaga linha (exclusão é pelo campo "excluida")
alter table public.tarefas enable row level security;
revoke all on public.tarefas from anon;
grant select, insert, update on public.tarefas to authenticated;
drop policy if exists "logados: ler tarefas"    on public.tarefas;
drop policy if exists "logados: criar tarefas"  on public.tarefas;
drop policy if exists "logados: alterar tarefas" on public.tarefas;
create policy "logados: ler tarefas"     on public.tarefas for select to authenticated using (true);
create policy "logados: criar tarefas"   on public.tarefas for insert to authenticated with check (true);
create policy "logados: alterar tarefas" on public.tarefas for update to authenticated using (true) with check (true);

-- cópia inicial a partir do documento principal (se a mesma tarefa aparecer 2x, fica a última)
insert into public.tarefas (id, dados, atualizado_em, atualizado_por)
select distinct on (t->>'id') t->>'id', t, coalesce((a.payload->>'_savedAt')::bigint, 0), 'cópia inicial'
from public.app_data a, jsonb_array_elements(coalesce(a.payload->'tasks','[]'::jsonb)) with ordinality as x(t, n)
where a.id = 1 and coalesce(t->>'id','') <> ''
order by t->>'id', n desc
on conflict (id) do update set dados = excluded.dados, atualizado_em = excluded.atualizado_em, excluida = false;

-- tarefas que não existem mais no documento ficam marcadas como excluídas
update public.tarefas set excluida = true
where not excluida and id not in (
  select t->>'id' from public.app_data a, jsonb_array_elements(coalesce(a.payload->'tasks','[]'::jsonb)) t where a.id = 1);

commit;

-- CONFERÊNCIA: os dois números devem ser iguais
select
  (select count(distinct t->>'id') from public.app_data a, jsonb_array_elements(coalesce(a.payload->'tasks','[]'::jsonb)) t where a.id = 1) as tarefas_no_documento,
  (select count(*) from public.tarefas where not excluida) as tarefas_na_tabela;
