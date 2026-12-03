-- Pet Sitter statistics: views counted once per member and day, never by oneself; only the Pet Sitter reads their numbers.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare v_stats jsonb; v_n integer;
begin
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  v_n := public.record_sitter_views('impression', array['00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c2',
                                                         '00000000-0000-0000-0000-0000000000b2']::uuid[]);
  assert v_n = 2, 'only Pet Sitters are counted';
  v_n := public.record_sitter_views('impression', array['00000000-0000-0000-0000-0000000000c1']::uuid[]);
  assert v_n = 0, 'once per member and day';
  perform public.record_sitter_views('profile_view', array['00000000-0000-0000-0000-0000000000c1']::uuid[]);
  begin perform * from public.sitter_stat_events; assert false, 'the events are not readable';
  exception when insufficient_privilege then null; end;
  begin perform public.my_sitter_stats(30); assert false, 'owners have no Pet Sitter stats';
  exception when others then assert sqlerrm = 'SITTERS_ONLY', sqlerrm; end;
  begin perform public.record_sitter_views('impression', (select array_agg(gen_random_uuid()) from generate_series(1, 61)));
    assert false, 'at most 60 at a time';
  exception when others then assert sqlerrm = 'TOO_MANY', sqlerrm; end;

  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000b2'); set local role authenticated;
  perform public.record_sitter_views('impression', array['00000000-0000-0000-0000-0000000000c1']::uuid[]);

  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  v_n := public.record_sitter_views('profile_view', array['00000000-0000-0000-0000-0000000000c1']::uuid[]);
  assert v_n = 0, 'one''s own visits do not count';
  v_stats := public.my_sitter_stats(30);
  assert (v_stats ->> 'impressions')::int = 2, v_stats::text;
  assert (v_stats ->> 'profileViews')::int = 1, v_stats::text;
  assert v_stats ? 'requests' and v_stats ? 'earnings' and v_stats ? 'prices' and v_stats ? 'ratings', v_stats::text;
  assert jsonb_typeof(v_stats -> 'earnings') = 'array';
  begin perform public.my_sitter_stats(12); assert false, 'only 7, 30 or 90 days';
  exception when others then assert sqlerrm = 'INVALID_PERIOD', sqlerrm; end;

  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c2'); set local role authenticated;
  assert (public.my_sitter_stats(7) ->> 'impressions')::int = 1, 'each Pet Sitter only sees their own numbers';
  reset role;
  raise notice 'sitter stats: views once per member and day, not by oneself, events unreadable, own numbers only';
end $$;
