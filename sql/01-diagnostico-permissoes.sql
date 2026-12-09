-- ═══════════════════════════════════════════════════════════════════════════
-- MdTec Gestão — DIAGNÓSTICO de permissões (só LÊ, não muda nada)
-- O SQL Editor mostra só o resultado do ÚLTIMO comando: selecione UMA consulta por vez (1, 2, 3, 4)
-- e clique em Run. Mande o resultado de cada uma.
-- ═══════════════════════════════════════════════════════════════════════════

-- 1) A tabela app_data tem a proteção por linha (RLS) ligada?
select relname as tabela, relrowsecurity as rls_ligado, relforcerowsecurity as rls_forcado
from pg_class where relname in ('app_data','tarefas') and relnamespace = 'public'::regnamespace;

-- 2) Regras atuais da tabela app_data
select policyname as regra, cmd as operacao, roles as quem, qual as condicao, with_check as condicao_gravar
from pg_policies where schemaname = 'public' and tablename = 'app_data' order by policyname;

-- 3) O que alguém SEM LOGIN (anon) consegue ler hoje? (simula e desfaz)
begin;
  set local role anon;
  select id, case when id >= 1000000000 then 'mídia' else 'linha ' || id end as o_que_um_anonimo_le
  from app_data where id < 1000000000 or id in (select id from app_data where id >= 1000000000 limit 3)
  order by id;
rollback;

-- 4) Colaboradores que ainda usam o LOGIN ANTIGO (sem conta segura no Supabase).
--    Se aparecer alguém aqui, a regra opcional "login antigo" do script 02 precisa ficar ligada.
select c->>'name' as colaborador, c->>'email' as email
from app_data a, jsonb_array_elements(a.payload->'collaborators') c
where a.id = 1
  and coalesce(c->>'_pwdHash','') <> ''
  and not exists (select 1 from auth.users u where lower(u.email) = lower(c->>'email'));
