-- sitter_booked_days answered HTTP 405 on the real project: declared STABLE, its RPC ran in a read-only
-- transaction, where the API's pre-request check (public.check_request, which counts every RPC per member) cannot
-- write its counter. Like the other RPCs it is now VOLATILE, so it runs in a normal transaction and is counted.
alter function public.sitter_booked_days(uuid[]) volatile;
