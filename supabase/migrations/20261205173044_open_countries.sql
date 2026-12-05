-- Launch in France only (founder's decision of 05/12/2026: the trade mark is filed in France first). The 30 European
-- countries stay configured (prices, Stripe), but members can join only from an open country. Reopening a country is
-- one line: update public.pricing_config set open = true where country = 'DE';
alter table public.pricing_config add column if not exists open boolean not null default false;
update public.pricing_config set open = (country = 'FR');

-- A member (signed-in API call) can create a profile, or move it, only in an open country. The server (service role,
-- SQL) is not limited, and a profile that does not change country is never refused.
create or replace function private.country_open(p_country text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select open from public.pricing_config where country = p_country), false);
$$;

-- Not security definer: current_user must stay the caller's role (authenticated for a member).
create or replace function private.profile_country_open()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon')
     and (tg_op = 'INSERT' or new.country is distinct from old.country)
     and not private.country_open(new.country) then
    raise exception 'COUNTRY_NOT_OPEN';
  end if;
  return new;
end;
$$;

drop trigger if exists a05_country_open on public.profiles;
grant execute on function private.country_open(text) to authenticated;

create trigger a05_country_open before insert or update of country on public.profiles
for each row execute function private.profile_country_open();
