-- Support desk (31/12/2026): numbered tickets from 1001, 2 a day per member, facts frozen at sending, the member never
-- reads the facts nor another member's ticket, the chat only if joined, support reply → « answered », member answer →
-- « open », closed stays closed; app errors grouped without e-mails or long numbers; alerts for a deleted account with
-- a running gift, a gift ending in 7 days, a failed Stripe job; admin tasks; everything admin-only (second factor).
begin;
create or replace function pg_temp.act(p_uid text, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000ea01', 'ana@example.com'), ('00000000-0000-0000-0000-00000000ea02', 'paul@example.com'),
  ('00000000-0000-0000-0000-00000000ea03', 'zoe@example.com'), ('00000000-0000-0000-0000-00000000eaad', 'admin@example.com');
insert into public.profiles (id, role, first_name, city_id, country, handle) values
  ('00000000-0000-0000-0000-00000000ea01', 'owner', 'Ana', 'paris', 'FR', 'AnaP'),
  ('00000000-0000-0000-0000-00000000ea02', 'sitter', 'Paul', 'paris', 'FR', 'PaulS'),
  ('00000000-0000-0000-0000-00000000ea03', 'owner', 'Zoé', 'paris', 'FR', 'ZoeG');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000ea02', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}');
insert into public.sitter_services (sitter_id, type, daily_rates) values
  ('00000000-0000-0000-0000-00000000ea02', 'boarding', '{"dogLarge":2340}');
insert into public.pets (id, owner_id, name, species, breed_id, weight_kg) values
  ('00000000-0000-0000-0000-00000000ea0f', '00000000-0000-0000-0000-00000000ea01', 'Moka', 'dog', 'dog-golden-retriever', 28);
insert into private.admins (user_id) values ('00000000-0000-0000-0000-00000000eaad');
update private.app_settings set value = 'false' where key = 'care_sheet_required';
update private.rate_limit_rules set max_hits = 2 where bucket = 'support_ticket';

do $$
declare v_req text; v_m uuid; v_t jsonb; v_t2 jsonb; v_id uuid; v_out jsonb; v_n integer; v_task bigint; v_job bigint;
  v_owner constant text := '00000000-0000-0000-0000-00000000ea01';
  v_sitter constant uuid := '00000000-0000-0000-0000-00000000ea02';
  v_zoe constant text := '00000000-0000-0000-0000-00000000ea03';
  v_admin constant text := '00000000-0000-0000-0000-00000000eaad';
begin
  -- A mission between Ana and Paul, with a message each.
  perform pg_temp.act(v_owner); set local role authenticated;
  v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000ea0f']::uuid[], 'boarding',
    current_date + 20, 2, array[v_sitter]::uuid[], 7000);
  reset role; perform pg_temp.act(v_sitter::text); set local role authenticated;
  perform public.respond_to_offer(v_req, v_sitter, 'accept');
  reset role;
  select id into v_m from public.missions where request_id = v_req;
  update public.missions set status = 'confirmed', confirmed_at = now() where id = v_m;
  insert into public.messages (mission_id, sender_id, body) values (v_m, v_owner::uuid, 'Bonjour Paul, mon numéro est le 06 12 34 56 78');
  insert into public.messages (mission_id, sender_id, body) values (v_m, v_sitter, 'Bonjour !');

  -- Ana reports Paul: ticket 1001, about Paul, facts frozen, chat joined.
  perform pg_temp.act(v_owner); set local role authenticated;
  begin perform public.create_support_ticket('member', '   '); assert false, 'empty';
  exception when raise_exception then assert sqlerrm = 'TEXT_REQUIRED', sqlerrm; end;
  begin perform public.create_support_ticket('nope', 'x'); assert false, 'kind';
  exception when raise_exception then assert sqlerrm = 'INVALID_KIND', sqlerrm; end;
  begin perform public.create_support_ticket('bug', 'x', null, false, v_zoe || '/a.jpg'); assert false, 'other folder';
  exception when raise_exception then assert sqlerrm = 'INVALID_PATH', sqlerrm; end;
  v_t := public.create_support_ticket('member', 'Il est arrivé avec 2 heures de retard.', v_m, true);
  assert (v_t ->> 'number')::bigint >= 1001, 'numbered from 1001';
  v_id := (v_t ->> 'id')::uuid;
  -- The member reads their ticket, without the facts.
  v_out := public.my_support_ticket(v_id);
  assert v_out ->> 'other_handle' = 'PaulS' and v_out -> 'facts' is null, 'no facts for the member';
  assert jsonb_array_length(v_out -> 'messages') = 1, 'first message';
  assert jsonb_array_length(public.my_support_tickets()) = 1, 'own list';
  begin perform count(facts) from public.support_tickets; assert false, 'facts column';
  exception when insufficient_privilege then null; end;
  v_t2 := public.create_support_ticket('other', 'Deuxième.');
  assert (v_t2 ->> 'number')::bigint = (v_t ->> 'number')::bigint + 1, 'next number';
  -- The third of the day is refused (HTTP 429).
  begin perform public.create_support_ticket('other', 'Troisième.'); assert false, 'limit';
  exception when sqlstate 'PGRST' then assert sqlerrm like '%RATE_LIMITED%', sqlerrm; end;
  reset role;
  select facts into v_out from public.support_tickets where id = v_id;
  assert exists (select 1 from jsonb_array_elements(v_out -> 'rows') r where r ->> 'label' = 'Compte'), 'facts about Paul';
  assert exists (select 1 from jsonb_array_elements(v_out -> 'timeline') r where r ->> 'text' = '1er message du Pet Sitter'), 'timeline';
  assert (select about_member from public.support_tickets where id = v_id) = v_sitter, 'about the other party';

  -- Nobody else reads it; a mission of others cannot be used.
  perform pg_temp.act(v_zoe); set local role authenticated;
  begin perform public.my_support_ticket(v_id); assert false, 'other member';
  exception when raise_exception then assert sqlerrm = 'NOT_FOUND', sqlerrm; end;
  begin perform public.create_support_ticket('mission', 'x', v_m); assert false, 'not my mission';
  exception when raise_exception then assert sqlerrm = 'NOT_FOUND', sqlerrm; end;
  assert (select count(*) from public.support_messages) = 0, 'no messages of others';
  begin perform public.admin_todo(); assert false, 'member';
  exception when raise_exception then assert sqlerrm = 'ADMIN_REQUIRED', sqlerrm; end;
  reset role;
  perform pg_temp.act(v_admin); set local role authenticated;
  begin perform public.admin_todo(); assert false, 'second factor';
  exception when raise_exception then assert sqlerrm = 'MFA_REQUIRED', sqlerrm; end;
  reset role;

  -- Two more reports about Paul by Zoé's missions would flag him; here: a second ticket about him from Zoé's side is
  -- impossible without a mission, so write two earlier ones directly.
  insert into public.support_tickets (member_id, kind, about_member, body, created_at)
    values (v_zoe::uuid, 'member', v_sitter, 'a', now() - interval '3 days'), (v_zoe::uuid, 'member', v_sitter, 'b', now() - interval '2 days');
  assert exists (select 1 from jsonb_array_elements(private.ticket_facts(v_owner::uuid, 'member', v_m, v_sitter, v_id) -> 'flags') f
                 where f ->> 'text' = '3ᵉ signalement contre @PaulS en 30 jours'), 'third report flagged';

  -- The admin: the list, the ticket with the chat, a reply, the member's answer, then « Traité ».
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  v_out := public.admin_todo();
  assert exists (select 1 from jsonb_array_elements(v_out -> 'tickets') x where x ->> 'id' = v_id::text), 'open ticket listed';
  v_out := public.admin_ticket(v_id);
  assert jsonb_array_length(v_out -> 'chat') = 2 and v_out ->> 'handle' = 'AnaP', 'chat joined';
  assert (select count(*) from public.support_messages) >= 1, 'the admin reads messages (Realtime)';
  v_out := public.admin_reply_ticket(v_id, 'Bonjour Ana, nous regardons.');
  assert v_out ->> 'member_id' = v_owner, 'reply';
  reset role;
  assert (select status from public.support_tickets where id = v_id) = 'answered', 'answered';
  assert (public.support_reply_email_details(v_id) ->> 'email') = 'ana@example.com', 'e-mail details';

  perform pg_temp.act(v_owner); set local role authenticated;
  assert (select count(*) from public.support_messages where ticket_id = v_id and author = 'support') = 1, 'the member reads the reply';
  perform public.reply_support_ticket(v_id, 'Merci !');
  reset role;
  assert (select status from public.support_tickets where id = v_id) = 'open', 'open again';
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  perform public.admin_close_ticket(v_id, 'Pet Sitter contacté');
  reset role;
  perform pg_temp.act(v_owner); set local role authenticated;
  begin perform public.reply_support_ticket(v_id, 'Encore'); assert false, 'closed';
  exception when raise_exception then assert sqlerrm = 'TICKET_CLOSED', sqlerrm; end;
  reset role;

  -- The chat stays out when the member did not join it.
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  assert public.admin_ticket((v_t2 ->> 'id')::uuid) -> 'chat' = 'null'::jsonb, 'chat not joined';
  reset role;

  -- App errors: members only (no account: refused), no e-mail nor long number kept, grouped, a fixed one comes back open.
  perform set_config('request.jwt.claims', '{"role":"anon"}', true); set local role anon;
  begin perform public.report_client_error('x', 'Accueil', '1', 'web'); assert false, 'anon refused';
  exception when insufficient_privilege then null; end;
  reset role;
  perform pg_temp.act(v_owner); set local role authenticated;
  perform public.report_client_error('TypeError: x is undefined for ana@example.com 0612345678', 'Paiement', '20270101', 'web');
  perform public.report_client_error('TypeError: x is undefined for bob@example.com 0798765432', 'Paiement', '20270101', 'ios');
  reset role;
  select count(*) into v_n from private.client_errors;
  assert v_n = 1, 'grouped: ' || v_n;
  assert (select message from private.client_errors) = 'TypeError: x is undefined for [e-mail] #', (select message from private.client_errors);
  assert (select hits from private.client_errors) = 2 and (select platform from private.client_errors) = 'plusieurs', 'hits';
end $$;

-- Second block: the limit is per day, so the bug ticket and alerts use Zoé.
do $$
declare v_t jsonb; v_out jsonb; v_task bigint; v_fp text; v_m uuid; v_job bigint;
  v_zoe constant text := '00000000-0000-0000-0000-00000000ea03';
  v_admin constant text := '00000000-0000-0000-0000-00000000eaad';
begin
  perform pg_temp.act(v_zoe); set local role authenticated;
  perform public.report_client_error('ReferenceError: foo', 'Accueil', '20270101', 'web');
  v_t := public.create_support_ticket('bug', 'Écran blanc');
  reset role;
  v_out := (select facts from public.support_tickets where id = (v_t ->> 'id')::uuid);
  assert exists (select 1 from jsonb_array_elements(v_out -> 'flags') f where f ->> 'text' like '1 erreur(s)%'), 'errors of the hour';

  select fingerprint into v_fp from private.client_errors where message = 'ReferenceError: foo';
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  v_out := public.admin_todo();
  assert jsonb_array_length(v_out -> 'bugs') = 2, 'two bugs';
  perform public.admin_fix_error(v_fp);
  reset role;
  assert (select status from private.client_errors where fingerprint = v_fp) = 'fixed', 'fixed';
  perform pg_temp.act(v_zoe); set local role authenticated;
  perform public.report_client_error('ReferenceError: foo', 'Accueil', '20270102', 'web');
  reset role;
  assert (select status from private.client_errors where fingerprint = v_fp) = 'open', 'back open';

  -- Alerts: a deleted account with a running gift (old handle kept), a gift ending in 7 days, a failed transfer.
  insert into private.membership_gifts (member_id, kind, months, starts_at, ends_at)
    values (v_zoe::uuid, 'club', 6, now(), now() + interval '5 days');
  perform private.alert_gifts_ending();
  assert exists (select 1 from private.admin_alerts where kind = 'gift_ending' and data ->> 'handle' = 'ZoeG'), 'gift ending';
  perform private.alert_gifts_ending();
  assert (select count(*) from private.admin_alerts where kind = 'gift_ending') = 1, 'once';
  update public.profiles set deleted_at = now(), handle = 'Membre123' where id = v_zoe::uuid;
  assert exists (select 1 from private.admin_alerts where kind = 'gift_lost' and data ->> 'handle' = 'ZoeG' and data ->> 'kind' = 'club'), 'gift lost';
  select mission_id into v_m from public.support_tickets where mission_id is not null limit 1;
  delete from private.stripe_jobs where mission_id = v_m;
  insert into private.stripe_jobs (mission_id, kind, amount_cents, reason) values (v_m, 'transfer', 5000, 'completed') returning id into v_job;
  update private.stripe_jobs set status = 'failed', last_error = 'account closed' where id = v_job;
  assert exists (select 1 from private.admin_alerts where kind = 'payment_failed' and ref = v_job::text and data ->> 'error' = 'account closed'), 'payment failed';
  v_task := (select id from private.admin_alerts where kind = 'gift_lost');
  assert (select count(*) from public.admin_pulses where kind in ('admin_alert', 'support_ticket', 'client_error')) >= 5, 'pulses';

  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  v_out := public.admin_todo();
  assert (select count(distinct x ->> 'kind') from jsonb_array_elements(v_out -> 'alerts') x) = 3, 'three kinds of alerts';
  perform public.admin_resolve_alert(v_task, 'done', 'Vu');
  assert not exists (select 1 from jsonb_array_elements(public.admin_todo() -> 'alerts') x where x ->> 'kind' = 'gift_lost'), 'resolved';
  begin perform public.admin_add_task('  '); assert false, 'empty task';
  exception when raise_exception then assert sqlerrm = 'TEXT_REQUIRED', sqlerrm; end;
  v_task := public.admin_add_task('Appeler l''avocat', current_date + 9);
  perform public.admin_set_task(v_task, true);
  assert (public.admin_todo() -> 'tasks' -> 0 ->> 'done_at') is not null, 'done';
  perform public.admin_set_task(v_task, null, true);
  assert jsonb_array_length(public.admin_todo() -> 'tasks') = 0, 'deleted';
  reset role;

  -- Screenshots of a closed account are listed for the purge.
  update public.support_tickets set screenshot_path = v_zoe || '/s.jpg' where id = (v_t ->> 'id')::uuid;
  assert exists (select 1 from public.support_files_to_purge() where id = (v_t ->> 'id')::uuid), 'purge';
  perform public.support_files_purged(array[(v_t ->> 'id')::uuid]);
  assert (select screenshot_path from public.support_tickets where id = (v_t ->> 'id')::uuid) is null, 'purged';
  raise notice 'support desk: numbered tickets, 2 a day, facts, replies, errors, alerts and tasks';
end $$;
rollback;
