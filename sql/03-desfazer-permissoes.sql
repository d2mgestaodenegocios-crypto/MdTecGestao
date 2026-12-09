-- MdTec Gestão — DESFAZ o 02-reforco-permissoes.sql: volta exatamente às regras guardadas antes.
begin;
do $$ declare r record; ult timestamptz; sql text; begin
  select max(guardado_em) into ult from public._backup_politicas;
  if ult is null then raise exception 'Não há regras guardadas em _backup_politicas.'; end if;
  for r in select policyname from pg_policies where schemaname='public' and tablename='app_data' loop
    execute format('drop policy %I on public.app_data', r.policyname);
  end loop;
  for r in select * from public._backup_politicas where guardado_em = ult loop
    sql := format('create policy %I on public.app_data as %s for %s to %s', r.policyname, r.permissive, r.cmd,
                  (select string_agg(case when x = 'public' then 'public' else quote_ident(x) end, ',') from unnest(r.roles) x));
    if r.qual is not null then sql := sql || ' using (' || r.qual || ')'; end if;
    if r.with_check is not null then sql := sql || ' with check (' || r.with_check || ')'; end if;
    execute sql;
  end loop;
end $$;
commit;
select policyname, cmd, roles from pg_policies where schemaname='public' and tablename='app_data' order by policyname;
