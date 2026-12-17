-- Civility: Madame or Monsieur only (founder's decision of 17/12/2026: no "I'd rather not say").
alter table public.personal_details
  drop constraint personal_details_civility_check,
  add constraint personal_details_civility_check check (civility in ('mrs', 'mr'));
