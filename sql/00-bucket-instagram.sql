-- MdTec Gestão — bucket de arquivos do Marketing (imagens, vídeos e logos)
-- Rodar UMA vez no Supabase: SQL Editor → New query → colar → Run.
-- Pode rodar de novo sem problema (não duplica nada).

-- 1) Bucket público "instagram" (leitura pelo link; limite de 50 MB por arquivo)
insert into storage.buckets (id, name, public, file_size_limit)
values ('instagram', 'instagram', true, 52428800)
on conflict (id) do update set public = true, file_size_limit = 52428800;

-- 2) Só usuários LOGADOS podem enviar, substituir e apagar arquivos.
--    (O modo convidado continua só vendo; se tentar enviar, o sistema usa o plano B no banco.)
drop policy if exists "instagram: logados leem"     on storage.objects;
drop policy if exists "instagram: logados enviam"   on storage.objects;
drop policy if exists "instagram: logados atualizam" on storage.objects;
drop policy if exists "instagram: logados apagam"   on storage.objects;

create policy "instagram: logados leem"
  on storage.objects for select to authenticated
  using (bucket_id = 'instagram');

create policy "instagram: logados enviam"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'instagram');

create policy "instagram: logados atualizam"
  on storage.objects for update to authenticated
  using (bucket_id = 'instagram') with check (bucket_id = 'instagram');

create policy "instagram: logados apagam"
  on storage.objects for delete to authenticated
  using (bucket_id = 'instagram');

-- 3) Conferência: deve mostrar uma linha com public = true
select id, public, file_size_limit from storage.buckets where id = 'instagram';
