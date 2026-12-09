-- ═══════════════════════════════════════════════════════════════════════════
-- MdTec Gestão — REFORÇO de permissões (RLS) da tabela app_data
--
-- PRÉ-REQUISITOS (nesta ordem):
--   1. O index.html NOVO já publicado (ele não lê mais o documento principal antes do login).
--   2. Rodar o 01-diagnostico-permissoes.sql e conferir a consulta 4 (login antigo).
--   3. Rodar PRIMEIRO no banco de HOMOLOGAÇÃO e testar: login, Kanban, Marketing e um link de convidado.
--
-- O QUE MUDA:
--   • Sem login (anon): só lê os módulos do link de convidado (linhas 2, 4, 5) e as opções (21),
--     e só grava nas linhas 2, 4 e 5. Antes, quem tivesse a chave pública (que fica no site) podia ler
--     tarefas, colaboradores, e-mails e senhas antigas.
--   • Logado: lê e grava como hoje; APAGAR só mídias (id ≥ 1.000.000.000) — protege contra exclusão
--     acidental de um módulo inteiro.
--   • As regras antigas são guardadas em _backup_politicas (o 03-desfazer-permissoes.sql restaura).
-- ═══════════════════════════════════════════════════════════════════════════
begin;

-- guarda as regras atuais antes de trocar
create table if not exists public._backup_politicas as
  select now() as guardado_em, * from pg_policies where false;
-- só guarda se o reforço AINDA NÃO foi aplicado (rodar 2x não pode sobrescrever o backup das regras originais)
insert into public._backup_politicas select now(), * from pg_policies where schemaname='public' and tablename='app_data'
  and not exists (select 1 from pg_policies where schemaname='public' and tablename='app_data' and policyname='logados: ler');
alter table public._backup_politicas enable row level security; -- ninguém pelo site acessa este backup

-- remove as regras atuais da app_data
do $$ declare r record; begin
  for r in select policyname from pg_policies where schemaname='public' and tablename='app_data' loop
    execute format('drop policy %I on public.app_data', r.policyname);
  end loop;
end $$;

alter table public.app_data enable row level security;

-- LOGADOS
create policy "logados: ler"            on public.app_data for select to authenticated using (true);
create policy "logados: criar"          on public.app_data for insert to authenticated with check (true);
create policy "logados: alterar"        on public.app_data for update to authenticated using (true) with check (true);
create policy "logados: apagar mídias"  on public.app_data for delete to authenticated using (id >= 1000000000);

-- SEM LOGIN (links de convidado dos módulos Contábil=2, Tributário=4, Folha=5; opções=21)
create policy "convidado: ler módulos"   on public.app_data for select to anon using (id in (2,4,5,21));
create policy "convidado: gravar módulos" on public.app_data for update to anon using (id in (2,4,5)) with check (id in (2,4,5));
create policy "convidado: gravar (upsert)" on public.app_data for insert to anon with check (id in (2,4,5));

-- ── OPCIONAL: LOGIN ANTIGO ────────────────────────────────────────────────
-- Só se a consulta 4 do diagnóstico mostrou colaboradores sem conta segura. Tire os "--" da linha abaixo.
-- Quando todos tiverem entrado uma vez pelo login seguro, apague esta regra:
--   drop policy "login antigo (temporário)" on public.app_data;
-- create policy "login antigo (temporário)" on public.app_data for select to anon using (id = 1);

commit;

-- Conferência: deve listar 7 regras (8 com a opcional)
select policyname, cmd, roles from pg_policies where schemaname='public' and tablename='app_data' order by policyname;
