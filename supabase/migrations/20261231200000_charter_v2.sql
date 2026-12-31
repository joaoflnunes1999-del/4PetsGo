-- Charte du Pet Sitter, version 2 (legal review of 31/12/2026): insurance worded as an obligation for the whole
-- mission, with the certificate on request, and « 4PetsGo ne fournit pas d'assurance ». Every Pet Sitter accepts it
-- again through the existing gate (CHARTER_VERSION = 2 in the app). Applied with the publication of the app only:
-- before that, the published app (version 1) could no longer record an acceptance.
create or replace function private.current_charter_version() returns smallint
  language sql immutable set search_path = '' as $$ select 2::smallint $$;
