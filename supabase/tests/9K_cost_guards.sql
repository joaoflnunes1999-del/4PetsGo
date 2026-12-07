-- Cost guards: upload quotas checked by the storage policies; payment jobs stop after 10 attempts.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare
  v_owner uuid := '00000000-0000-0000-0000-00000000c501';
  v_job bigint;
  v_mission uuid;
  i int;
begin
  insert into auth.users (id) values (v_owner);
  insert into public.profiles (id, role, first_name, city_id, country) values (v_owner, 'owner', 'Quota', 'paris', 'FR');
  perform pg_temp.act(v_owner::text); set local role authenticated;
  -- Avatars: 3 objects at most per member; another folder is refused anyway.
  for i in 1..3 loop
    insert into storage.objects (bucket_id, name) values ('avatars', v_owner || '/a' || i || '.jpg');
  end loop;
  begin insert into storage.objects (bucket_id, name) values ('avatars', v_owner || '/a4.jpg'); assert false, 'avatar quota';
  exception when insufficient_privilege then null; end;
  -- Pet photos: 120 uploads an hour (a photo and its thumbnail, since 07/12/2026).
  for i in 1..120 loop
    insert into storage.objects (bucket_id, name) values ('pet-photos', v_owner || '/p/' || i || '.jpg');
  end loop;
  begin insert into storage.objects (bucket_id, name) values ('pet-photos', v_owner || '/p/121.jpg'); assert false, 'hourly quota';
  exception when insufficient_privilege then null; end;
  reset role;
  -- An hour later the member can upload again.
  update storage.objects set created_at = now() - interval '2 hours' where owner = v_owner;
  perform pg_temp.act(v_owner::text); set local role authenticated;
  insert into storage.objects (bucket_id, name) values ('pet-photos', v_owner || '/p/121.jpg');
  reset role;

  -- A payment job that keeps failing stops after 10 attempts, with a growing pause.
  select id into v_mission from public.missions limit 1;
  insert into private.stripe_jobs (mission_id, kind, amount_cents, reason) values (v_mission, 'refund', 100, 'cancelled') returning id into v_job;
  for i in 1..9 loop
    perform public.stripe_job_failed(v_job, 'network', true);
    assert (select status from private.stripe_jobs where id = v_job) = 'pending', 'retried ' || i;
  end loop;
  assert (select run_after from private.stripe_jobs where id = v_job) > now() + interval '3 hours', 'backoff grows';
  perform public.stripe_job_failed(v_job, 'network', true);
  assert (select status from private.stripe_jobs where id = v_job) = 'failed', 'stops after 10 attempts';
  raise notice 'cost guards: upload quotas per member (hourly and total), payment jobs stop after 10 attempts';
end $$;
