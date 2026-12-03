-- Cost audit (founder's request, 03/12/2026): a bug, a bot or a traffic peak must never run up the bill.

-- 1. Size and type limits on every bucket written by members (pet photos and avatars had none).
update storage.buckets set file_size_limit = 10485760, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
  where id = 'pet-photos';
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
  where id = 'avatars';
update storage.buckets set file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
  where id = 'breed-images';

-- 2. Upload quotas per member, checked by the storage policies themselves (a bot calling the Storage API
-- directly is limited too): uploads in the last hour and objects kept in the bucket.
create or replace function private.storage_quota_ok(p_bucket text, p_per_hour integer, p_total integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*) from storage.objects o
          where o.bucket_id = p_bucket and o.owner = auth.uid() and o.created_at > now() - interval '1 hour') < p_per_hour
     and (select count(*) from storage.objects o where o.bucket_id = p_bucket and o.owner = auth.uid()) < p_total;
$$;
revoke all on function private.storage_quota_ok(text, integer, integer) from public, anon;
grant execute on function private.storage_quota_ok(text, integer, integer) to authenticated;

alter policy pet_photos_objects_owner_write on storage.objects
  with check (bucket_id = 'pet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
              and private.storage_quota_ok('pet-photos', 60, 600));
alter policy avatars_objects_write on storage.objects
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
              and private.storage_quota_ok('avatars', 10, 3));
alter policy showcase_objects_write on storage.objects
  with check (bucket_id = 'showcase' and (storage.foldername(name))[1] = (select auth.uid())::text
              and private.is_pro((select auth.uid())) and private.storage_quota_ok('showcase', 30, 24));
alter policy mission_files_objects_write on storage.objects
  with check (
    bucket_id = 'mission-files'
    and exists (
      select 1 from public.missions m
      where m.id = ((storage.foldername(objects.name))[1])::uuid
        and ((select auth.uid()) = m.owner_id or (select auth.uid()) = m.sitter_id)
        and m.status = any (array['confirmed', 'in_progress'])
    )
    and private.storage_quota_ok('mission-files', 60, 500)
  );

-- 3. Payment jobs: at most 10 attempts, then « failed » (looked at by hand); exponential backoff with jitter.
create or replace function public.stripe_job_failed(p_job bigint, p_error text, p_retry boolean default true)
returns void
language sql
security definer
set search_path = ''
as $$
  update private.stripe_jobs set
    attempts = attempts + 1,
    last_error = left(coalesce(p_error, ''), 500),
    status = case when p_retry and attempts + 1 < 10 then 'pending' else 'failed' end,
    run_after = now() + least(interval '6 hours', interval '5 minutes' * power(2, least(attempts, 6)))
                      * (0.8 + random() * 0.4)
  where id = p_job and status = 'pending';
$$;

-- 4. Indexes for the orderings and filters of the app's reads.
create index if not exists booking_requests_created_idx on public.booking_requests (created_at desc);
create index if not exists missions_status_idx on public.missions (status);
