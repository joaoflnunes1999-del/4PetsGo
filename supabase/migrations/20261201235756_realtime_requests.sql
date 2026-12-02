-- Live negotiation (phase 2, block 2): requests, threads and offers are broadcast by Supabase Realtime, so the
-- Pet Sitter sees a new request, and the Owner a counter-offer, at once on the iPhone and the web app. Realtime
-- applies the same RLS: each member only receives the rows they may read.
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['booking_requests', 'negotiation_threads', 'offers'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
