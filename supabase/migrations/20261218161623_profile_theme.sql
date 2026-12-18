-- Night mode (founder's decision of 18/12/2026): the member's day / night choice follows the account to every device.
-- null = never chosen (the device keeps its own); written by the member like the language.
alter table public.profiles add column theme text check (theme in ('auto', 'light', 'dark'));
